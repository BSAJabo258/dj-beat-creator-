package com.bau.bc16;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.DocumentsContract;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.Enumeration;
import java.io.RandomAccessFile;
import java.io.FileInputStream;
import java.io.InputStream;
import java.util.Locale;

/* Folder picker for the kit library. The WebView cannot pick folders, so this uses Android's own folder chooser
   (opens at Downloads), lists the sound files and zips inside it (all subfolders), and hands the bytes to the page in chunks. */
@CapacitorPlugin(name = "FolderPick")
public class FolderPickPlugin extends Plugin {
  private static final int MAX_FILES = 6000;

  @PluginMethod
  public void pick(PluginCall call) {
    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
    try {
      i.putExtra(DocumentsContract.EXTRA_INITIAL_URI,
          Uri.parse("content://com.android.externalstorage.documents/document/primary%3ADownload"));
    } catch (Exception e) { /* optional hint */ }
    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
    startActivityForResult(call, i, "picked");
  }

  @ActivityCallback
  private void picked(PluginCall call, ActivityResult r) {
    if (call == null) return;
    if (r.getResultCode() != Activity.RESULT_OK || r.getData() == null || r.getData().getData() == null) {
      call.reject("cancelled");
      return;
    }
    final Uri tree = r.getData().getData();
    try {
      getContext().getContentResolver().takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION);
    } catch (Exception e) { /* still works for this session */ }
    scanTree(call, tree);
  }

  /* Re-list a folder the person picked earlier (permission was kept), so new zips can load without opening the chooser. */
  @PluginMethod
  public void scan(PluginCall call) {
    String t = call.getString("tree");
    if (t == null) { call.reject("no saved folder"); return; }
    if (t.startsWith("path:")) { scanPathCall(call, t.substring(5)); return; }
    scanTree(call, Uri.parse(t));
  }

  private void scanTree(PluginCall call, final Uri tree) {
    new Thread(() -> {
      try {
        JSArray out = new JSArray();
        String rootId = DocumentsContract.getTreeDocumentId(tree);
        String rootName = rootId.contains(":") ? rootId.substring(rootId.lastIndexOf(':') + 1) : rootId;
        if (rootName.contains("/")) rootName = rootName.substring(rootName.lastIndexOf('/') + 1);
        if (rootName.isEmpty()) rootName = "Folder";
        walk(tree, rootId, rootName, out);
        JSObject o = new JSObject();
        o.put("files", out);
        o.put("root", rootName);
        o.put("tree", tree.toString());
        call.resolve(o);
      } catch (Exception e) {
        call.reject("Could not read that folder: " + e.getMessage());
      }
    }).start();
  }

  private void walk(Uri tree, String docId, String path, JSArray out) throws Exception {
    if (out.length() >= MAX_FILES) return;
    Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(tree, docId);
    String[] cols = {DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME,
        DocumentsContract.Document.COLUMN_MIME_TYPE, DocumentsContract.Document.COLUMN_SIZE};
    try (Cursor c = getContext().getContentResolver().query(kids, cols, null, null, null)) {
      if (c == null) return;
      while (c.moveToNext()) {
        String id = c.getString(0), name = c.getString(1), mime = c.getString(2);
        long size = c.isNull(3) ? 0 : c.getLong(3);
        if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) {
          walk(tree, id, path + "/" + name, out);
        } else {
          String n = name == null ? "" : name.toLowerCase(Locale.ROOT);
          boolean ok = n.endsWith(".zip") || n.endsWith(".wav") || n.endsWith(".mp3") || n.endsWith(".aif") || n.endsWith(".aiff")
              || n.endsWith(".flac") || n.endsWith(".ogg") || n.endsWith(".m4a");
          if (ok && !n.startsWith("._") && out.length() < MAX_FILES) {
            JSObject f = new JSObject();
            f.put("name", name);
            f.put("path", path + "/" + name);
            f.put("size", size);
            f.put("uri", DocumentsContract.buildDocumentUriUsingTree(tree, id).toString());
            out.put(f);
          }
        }
      }
    }
  }


  /* "All files access": lets a sideloaded app read the Downloads folder directly, with no folder chooser. */
  @PluginMethod
  public void hasAllFiles(PluginCall call) {
    JSObject o = new JSObject();
    boolean sup = Build.VERSION.SDK_INT >= 30;
    o.put("supported", sup);
    o.put("granted", sup && Environment.isExternalStorageManager());
    call.resolve(o);
  }

  @PluginMethod
  public void askAllFiles(PluginCall call) {
    try {
      Intent i = new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
      i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      getContext().startActivity(i);
      call.resolve();
    } catch (Exception e) {
      try {
        Intent i = new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
      } catch (Exception e2) { call.reject("Could not open the settings screen: " + e2.getMessage()); }
    }
  }

  @PluginMethod
  public void scanPath(PluginCall call) {
    String p = call.getString("path");
    scanPathCall(call, p == null ? Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS).getAbsolutePath() : p);
  }

  private void scanPathCall(PluginCall call, final String path) {
    new Thread(() -> {
      try {
        File root = new File(path);
        if (!root.isDirectory()) { call.reject("That folder does not exist: " + path); return; }
        File[] probe = root.listFiles();
        if (probe == null) { call.reject("Android blocked reading that folder. Allow All files access first."); return; }
        JSArray out = new JSArray();
        walkFile(root, root.getName(), out);
        JSObject o = new JSObject();
        o.put("files", out);
        o.put("root", root.getName());
        o.put("tree", "path:" + path);
        call.resolve(o);
      } catch (Exception e) { call.reject("Could not read that folder: " + e.getMessage()); }
    }).start();
  }

  private static boolean soundName(String n) {
    return n.endsWith(".zip") || n.endsWith(".wav") || n.endsWith(".mp3") || n.endsWith(".aif") || n.endsWith(".aiff")
        || n.endsWith(".flac") || n.endsWith(".ogg") || n.endsWith(".m4a");
  }

  private void walkFile(File dir, String path, JSArray out) {
    if (out.length() >= MAX_FILES) return;
    File[] kids = dir.listFiles();
    if (kids == null) return;
    for (File f : kids) {
      if (out.length() >= MAX_FILES) return;
      String nm = f.getName();
      if (nm.startsWith(".")) continue;
      if (f.isDirectory()) { walkFile(f, path + "/" + nm, out); continue; }
      if (soundName(nm.toLowerCase(Locale.ROOT)) && !nm.startsWith("._")) {
        try {
          JSObject o = new JSObject();
          o.put("name", nm);
          o.put("path", path + "/" + nm);
          o.put("size", f.length());
          o.put("uri", Uri.fromFile(f).toString());
          out.put(o);
        } catch (Exception e) { /* skip */ }
      }
    }
  }

  /* ---------- zip streaming: list a zip, then read one sound at a time, so a 2 GB zip never sits in memory ---------- */
  private final Map<String, ZipFile> zips = new HashMap<>();
  private final Map<String, Boolean> temps = new HashMap<>();

  private synchronized ZipFile zf(String path) throws Exception {
    ZipFile z = zips.get(path);
    if (z == null) { z = new ZipFile(new File(path)); zips.put(path, z); }
    return z;
  }

  private File materialize(String uri) throws Exception {
    if (uri.startsWith("file:")) return new File(Uri.parse(uri).getPath());
    File out = File.createTempFile("unpack", ".zip", getContext().getCacheDir());
    try (InputStream in = getContext().getContentResolver().openInputStream(Uri.parse(uri)); OutputStream os = new FileOutputStream(out)) {
      if (in == null) throw new Exception("cannot open");
      byte[] buf = new byte[1 << 20];
      int k;
      while ((k = in.read(buf)) > 0) os.write(buf, 0, k);
    }
    temps.put(out.getAbsolutePath(), true);
    return out;
  }

  @PluginMethod
  public void zipList(PluginCall call) {
    final String uri = call.getString("uri");
    if (uri == null) { call.reject("no uri"); return; }
    new Thread(() -> {
      try {
        File f = materialize(uri);
        ZipFile z = zf(f.getAbsolutePath());
        JSArray arr = new JSArray();
        Enumeration<? extends ZipEntry> en = z.entries();
        while (en.hasMoreElements() && arr.length() < MAX_FILES) {
          ZipEntry e = en.nextElement();
          if (e.isDirectory()) continue;
          String nm = e.getName();
          String low = nm.toLowerCase(Locale.ROOT);
          String base = low.substring(low.lastIndexOf('/') + 1);
          if (low.startsWith("__macosx") || base.startsWith("._") || base.startsWith(".")) continue;
          if (!(low.endsWith(".zip") || soundName(low))) continue;
          JSObject o = new JSObject();
          o.put("name", nm);
          o.put("size", e.getSize());
          arr.put(o);
        }
        JSObject r = new JSObject();
        r.put("id", f.getAbsolutePath());
        r.put("entries", arr);
        call.resolve(r);
      } catch (Exception e) { call.reject("Could not open that zip: " + e.getMessage()); }
    }).start();
  }

  @PluginMethod
  public void zipRead(PluginCall call) {
    final String id = call.getString("id"), name = call.getString("name");
    /* the size in the zip header can be missing (-1) or false, so the cap is enforced on the bytes actually read */
    final long max = Math.min(call.getLong("max", 40L * 1024 * 1024), 200L * 1024 * 1024);
    if (id == null || name == null) { call.reject("missing"); return; }
    new Thread(() -> {
      try {
        ZipFile z = zf(id);
        ZipEntry e = z.getEntry(name);
        if (e == null) { call.reject("no such entry"); return; }
        if (e.getSize() > max) { call.reject("too big"); return; }
        java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream((int) Math.max(1024, Math.min(e.getSize(), max)));
        try (InputStream in = z.getInputStream(e)) {
          byte[] buf = new byte[1 << 16];
          int k;
          long total = 0;
          while ((k = in.read(buf)) > 0) {
            total += k;
            if (total > max) { call.reject("too big"); return; }
            bo.write(buf, 0, k);
          }
        }
        JSObject o = new JSObject();
        o.put("data", Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
        call.resolve(o);
      } catch (Exception e) { call.reject("read failed: " + e.getMessage()); }
    }).start();
  }

  @PluginMethod
  public void zipExtract(PluginCall call) {
    final String id = call.getString("id"), name = call.getString("name");
    if (id == null || name == null) { call.reject("missing"); return; }
    new Thread(() -> {
      try {
        ZipFile z = zf(id);
        ZipEntry e = z.getEntry(name);
        if (e == null) { call.reject("no such entry"); return; }
        File cache = getContext().getCacheDir();
        /* a nested zip is written to the cache: stop at 2 GB, or before the disk is nearly full */
        final long cap = Math.max(0, Math.min(2L * 1024 * 1024 * 1024, cache.getUsableSpace() - 256L * 1024 * 1024));
        if (e.getSize() > cap) { call.reject("too big for the free space"); return; }
        File out = File.createTempFile("nested", ".zip", cache);
        boolean okWrite = false;
        try (InputStream in = z.getInputStream(e); OutputStream os = new FileOutputStream(out)) {
          byte[] buf = new byte[1 << 20];
          int k;
          long total = 0;
          while ((k = in.read(buf)) > 0) {
            total += k;
            if (total > cap) throw new Exception("too big for the free space");
            os.write(buf, 0, k);
          }
          okWrite = true;
        } finally {
          if (!okWrite) out.delete();
        }
        temps.put(out.getAbsolutePath(), true);
        JSObject o = new JSObject();
        o.put("uri", Uri.fromFile(out).toString());
        call.resolve(o);
      } catch (Exception e) { call.reject("extract failed: " + e.getMessage()); }
    }).start();
  }

  @PluginMethod
  public void zipDone(PluginCall call) {
    final String id = call.getString("id");
    if (id != null) {
      synchronized (this) {
        try { ZipFile z = zips.remove(id); if (z != null) z.close(); } catch (Exception e) { /* ignore */ }
      }
      if (temps.remove(id) != null) { try { new File(id).delete(); } catch (Exception e) { /* ignore */ } }
    }
    call.resolve();
  }

  @PluginMethod
  public void read(PluginCall call) {
    final String uri = call.getString("uri");
    final long offset = call.getLong("offset", 0L);
    final int length = call.getInt("length", 3 * 1024 * 1024);
    if (uri == null) { call.reject("no uri"); return; }
    if (uri.startsWith("file:")) {
      new Thread(() -> {
        try (RandomAccessFile raf = new RandomAccessFile(new File(Uri.parse(uri).getPath()), "r")) {
          raf.seek(offset);
          byte[] buf = new byte[length];
          int n = 0;
          while (n < length) {
            int k = raf.read(buf, n, length - n);
            if (k < 0) break;
            n += k;
          }
          byte[] used = n == length ? buf : java.util.Arrays.copyOf(buf, n);
          JSObject o = new JSObject();
          o.put("data", Base64.encodeToString(used, Base64.NO_WRAP));
          o.put("n", n);
          call.resolve(o);
        } catch (Exception e) { call.reject("read failed: " + e.getMessage()); }
      }).start();
      return;
    }
    new Thread(() -> {
      try (ParcelFileDescriptor pfd = getContext().getContentResolver().openFileDescriptor(Uri.parse(uri), "r")) {
        if (pfd == null) { call.reject("cannot open"); return; }
        FileInputStream in = new FileInputStream(pfd.getFileDescriptor());
        in.getChannel().position(offset);
        byte[] buf = new byte[length];
        int n = 0;
        while (n < length) {
          int k = in.read(buf, n, length - n);
          if (k < 0) break;
          n += k;
        }
        byte[] used = n == length ? buf : java.util.Arrays.copyOf(buf, n);
        JSObject o = new JSObject();
        o.put("data", Base64.encodeToString(used, Base64.NO_WRAP));
        o.put("n", n);
        call.resolve(o);
      } catch (Exception e) {
        call.reject("read failed: " + e.getMessage());
      }
    }).start();
  }
}
