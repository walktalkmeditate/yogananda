import Foundation
import Security

/// The lamp on the home screen, as the altar last told of it. The app writes it down, and the widget reads it.
struct Lamp: Codable, Equatable {
    /// From this minute of the day on, it stands in this light.
    struct Light: Codable, Equatable {
        let minute: Int
        let picture: String
    }

    static let kind = "lamp"
    /// Touched, it leads to the altar of five, and if nobody has lit that yet today, lights it.
    static let way = URL(string: "altar:/#light")!
    /// Both may read the keychain that is named first in their entitlements. A storage of their own would have to be registered by hand with Apple.
    private static let place: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: "app.yogananda.altar", kSecAttrAccount: kind]

    /// Until when it burns, if it was lit, by the clock on the wall.
    var until: String?
    var light: [Light]

    static var kept: Lamp? {
        var found: CFTypeRef?
        SecItemCopyMatching(place.merging([kSecReturnData: true]) { $1 } as CFDictionary, &found)
        return (found as? Data).flatMap { try? JSONDecoder().decode(Lamp.self, from: $0) }
    }

    func keep() {
        guard let data = try? JSONEncoder().encode(self) else { return }
        /* The lamp changes while the phone is locked, too. */
        let told: [CFString: Any] = [kSecValueData: data, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlock]
        if SecItemUpdate(Self.place as CFDictionary, told as CFDictionary) == errSecItemNotFound {
            SecItemAdd(Self.place.merging(told) { $1 } as CFDictionary, nil)
        }
    }
}
