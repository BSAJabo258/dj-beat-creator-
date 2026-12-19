// swift-tools-version: 6.0
// BC-16 for iPhone (docs/IPHONE.md). The same single-file BC-16 the Android app runs
// (dist/DJ_Beat_Creator.html), in a native iPhone shell built with xtool (MIT,
// github.com/xtool-org/xtool). BC16Core is plain Foundation: `swift test` runs on Linux too.

import PackageDescription

let package = Package(
    name: "BC16",
    platforms: [.iOS(.v17), .macOS(.v14)],
    products: [
        .library(name: "BC16", targets: ["BC16"]),
        .library(name: "BC16Core", targets: ["BC16Core"]),
    ],
    targets: [
        .target(name: "BC16Core"),
        .target(name: "BC16", dependencies: ["BC16Core"]),
        .testTarget(name: "BC16CoreTests", dependencies: ["BC16Core"]),
    ],
    swiftLanguageModes: [.v5]
)
