import Capacitor

/// Every address of the site is a page of its own. Capacitor expects an app to have only one.
struct Pages: Router {
    var basePath = ""

    func route(for path: String) -> String {
        let isFile = !(path as NSString).pathExtension.isEmpty
        return ([basePath, path] + (isFile ? [] : ["index.html"])).joined(separator: "/")
    }
}
