import Foundation
import XCTest
@testable import BC16Core

final class AppFilesTests: XCTestCase {
    func testOnlyThePageItselfIsServedFromBC16sOwnAddress() {
        XCTAssertEqual(AppFiles.file(for: AppFiles.start), AppFiles.page)
        XCTAssertEqual(AppFiles.file(for: URL(string: "bc16://app/")!), AppFiles.page)
        XCTAssertNil(AppFiles.file(for: URL(string: "bc16://app/version.json")!))
        XCTAssertNil(AppFiles.file(for: URL(string: "bc16://app/../../etc/passwd")!))
        XCTAssertNil(AppFiles.file(for: URL(string: "bc16://other/index.html")!))
        XCTAssertNil(AppFiles.file(for: URL(string: "https://app/index.html")!))
    }

    func testLinksStayOpenInSafariOrAreBlocked() {
        XCTAssertEqual(AppFiles.navigate(AppFiles.start), .stay)
        XCTAssertEqual(AppFiles.navigate(URL(string: "blob:bc16://app/123")!), .stay)
        XCTAssertEqual(AppFiles.navigate(URL(string: "data:text/plain,hi")!), .stay)
        XCTAssertEqual(AppFiles.navigate(URL(string: "https://github.com/x")!), .safari)
        XCTAssertEqual(AppFiles.navigate(URL(string: "http://example.com/")!), .block)
        XCTAssertEqual(AppFiles.navigate(URL(string: "file:///etc/hosts")!), .block)
        XCTAssertEqual(AppFiles.navigate(URL(string: "javascript:alert(1)")!), .block)
        XCTAssertEqual(AppFiles.navigate(nil), .block)
    }

    func testOnlyBC16sOwnPageMayUseTheMicrophone() {
        XCTAssertTrue(AppFiles.mayRecord(scheme: "bc16", host: "app"))
        XCTAssertFalse(AppFiles.mayRecord(scheme: "https", host: "evil.example"))
        XCTAssertFalse(AppFiles.mayRecord(scheme: "bc16", host: "other"))
    }

    func testExportNamesHaveNoFoldersAndAreNeverEmpty() {
        XCTAssertEqual(AppFiles.safeName("RecordIt.bc16"), "RecordIt.bc16")
        XCTAssertEqual(AppFiles.safeName("../../evil.wav"), "evil.wav")
        XCTAssertEqual(AppFiles.safeName("a\\b\\beat.wav"), "beat.wav")
        XCTAssertEqual(AppFiles.safeName(".hidden"), "hidden")
        XCTAssertEqual(AppFiles.safeName(""), "bc16-export")
        XCTAssertEqual(AppFiles.safeName(nil), "bc16-export")
        let long = AppFiles.safeName(String(repeating: "x", count: 300) + ".wav")
        XCTAssertTrue(long.count <= 120 && long.hasSuffix(".wav"))
    }
}
