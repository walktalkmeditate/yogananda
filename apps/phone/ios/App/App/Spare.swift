import Foundation

/// What somebody would miss if this phone were lost, as the site wrote it down. It goes along with the phone's own backup, and into its
/// owner's iCloud as well, because an app that is deleted and put back finds nothing else there.
enum Spare {
    private static let name = "spare"
    private static let file = URL.applicationSupportDirectory.appendingPathComponent("spare.json")
    private static let cloud = NSUbiquitousKeyValueStore.default
    /// In bytes. More than this iCloud doesn't hold for an app.
    private static let most = 1_000_000

    static var all: [String] {
        let here = try? String(contentsOf: file, encoding: .utf8)
        let there = cloud.data(forKey: name).flatMap { try? ($0 as NSData).decompressed(using: .zlib) }.flatMap { String(data: $0 as Data, encoding: .utf8) }
        return [here, there].compactMap { $0 }
    }

    static func keep(_ spare: String) throws {
        let data = Data(spare.utf8)
        try FileManager.default.createDirectory(at: .applicationSupportDirectory, withIntermediateDirectories: true)
        try data.write(to: file, options: .atomic)
        let small = try (data as NSData).compressed(using: .zlib) as Data
        if small.count < most { cloud.set(small, forKey: name) }
    }

    /// Called whenever another phone of the same person has written one, and when theirs first arrives on a new one.
    static func onArrival(_ hears: @escaping () -> Void) {
        NotificationCenter.default.addObserver(forName: NSUbiquitousKeyValueStore.didChangeExternallyNotification, object: cloud, queue: .main) { _ in hears() }
        cloud.synchronize()
    }
}
