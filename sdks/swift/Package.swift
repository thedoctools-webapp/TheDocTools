// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "DocToolsAuth",
    platforms: [
        .iOS(.v14),
        .macOS(.v11),
        .visionOS(.v1),
    ],
    products: [
        .library(name: "DocToolsAuth", targets: ["DocToolsAuth"]),
    ],
    targets: [
        .target(
            name: "DocToolsAuth",
            path: "Sources/DocToolsAuth"
        ),
        .testTarget(
            name: "DocToolsAuthTests",
            dependencies: ["DocToolsAuth"],
            path: "Tests/DocToolsAuthTests"
        ),
    ]
)
