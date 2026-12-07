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

  @PluginMethod
  public void read(PluginCall call) {
    final String uri = call.getString("uri");
    final long offset = call.getLong("offset", 0L);
    final int length = call.getInt("length", 3 * 1024 * 1024);
    if (uri == null) { call.reject("no uri"); return; }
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
