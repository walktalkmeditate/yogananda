import Foundation

/// The chapters that somebody wants to hear with no signal. The phone fetches them by itself, even while the app sleeps.
final class Recordings: NSObject, URLSessionDownloadDelegate {
    static let shared = Recordings()

    struct Recording {
        let address: String
        let made: String
        /// How much of it has come, 0 to 1.
        let share: Double
        let file: URL
    }

    /// What is heard, and how loud it is as it goes, which the flames follow.
    private static let kinds = ["mp3", "json"]
    private static let folder = URL.applicationSupportDirectory.appendingPathComponent("voice")
    private static let notQuite = 0.99

    private lazy var session: URLSession = {
        let way = URLSessionConfiguration.background(withIdentifier: "app.yogananda.altar.recordings")
        /* Whatever has come meanwhile is taken in when somebody opens the app again. */
        way.sessionSendsLaunchEvents = false
        return URLSession(configuration: way, delegate: self, delegateQueue: nil)
    }()

    /// One that is on its way goes on.
    func fetch(address: String, made: String, from: String) async throws {
        guard let chapter = address.wholeMatch(of: /\/voice\/chapter-(\d+)\.mp3/)?.1, made.wholeMatch(of: /[0-9a-f]{16}/) != nil else { throw URLError(.badURL) }
        try FileManager.default.createDirectory(at: Self.folder, withIntermediateDirectories: true)
        var (folder, apart) = (Self.folder, URLResourceValues())
        /* They can be fetched again, and would fill somebody's iCloud. */
        apart.isExcludedFromBackup = true
        try folder.setResourceValues(apart)
        let coming = await session.allTasks.compactMap(\.taskDescription)
        for kind in Self.kinds {
            let name = "chapter-\(chapter).\(made).\(kind)"
            guard !coming.contains(name), !isHere(name), let url = URL(string: from + address.replacing(/mp3$/, with: kind)) else { continue }
            let task = session.downloadTask(with: url)
            task.taskDescription = name
            task.resume()
        }
    }

    func all() async -> [Recording] {
        let coming = Dictionary(await session.allTasks.map { ($0.taskDescription ?? "", $0) }) { $1 }
        let here = (try? FileManager.default.contentsOfDirectory(atPath: Self.folder.path)) ?? []
        let known = Set((Array(coming.keys) + here).compactMap { $0.wholeMatch(of: /(chapter-\d+)\.([0-9a-f]{16})\.(?:mp3|json)/) }.map { [String($0.1), String($0.2)] })
        return known.compactMap { one in
            let names = Self.kinds.map { "\(one[0]).\(one[1]).\($0)" }
            let isWhole = names.allSatisfy(isHere)
            /* If half of it is there and nothing more is coming, it isn't there. */
            guard isWhole || names.allSatisfy({ isHere($0) || coming[$0] != nil }) else { return nil }
            let sound = coming[names[0]].map { $0.countOfBytesExpectedToReceive > 0 ? Double($0.countOfBytesReceived) / Double($0.countOfBytesExpectedToReceive) : 0 }
            return Recording(address: "/voice/\(one[0]).mp3", made: one[1], share: isWhole ? 1 : min(sound ?? 1, Self.notQuite), file: Self.folder.appendingPathComponent(names[0]))
        }
    }

    func letGo(address: String) async {
        let chapter = ((address as NSString).lastPathComponent as NSString).deletingPathExtension + "."
        for task in await session.allTasks where task.taskDescription?.hasPrefix(chapter) == true { task.cancel() }
        for name in (try? FileManager.default.contentsOfDirectory(atPath: Self.folder.path)) ?? [] where name.hasPrefix(chapter) {
            try? FileManager.default.removeItem(at: Self.folder.appendingPathComponent(name))
        }
    }

    private func isHere(_ name: String) -> Bool { FileManager.default.fileExists(atPath: Self.folder.appendingPathComponent(name).path) }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo came: URL) {
        guard let name = downloadTask.taskDescription, (downloadTask.response as? HTTPURLResponse)?.statusCode == 200 else { return }
        let place = Self.folder.appendingPathComponent(name)
        try? FileManager.default.removeItem(at: place)
        try? FileManager.default.moveItem(at: came, to: place)
    }
}
