# iOS for Xcode 14.2
## Public website photos
- [x] Add ten new photos across the homepage, driver and business pages, including a homepage background.
- [x] Verify all photos load without horizontal overflow at desktop and phone sizes; only public website pages changed.

- [x] Add the isolated hosted iPhone map; 17 compatibility/message checks passed and map-only/login isolation verified. Publish before legacy rebuild/sync; actual map rendering and iPhone gestures remain device checks.
- [x] Correct phone booking sizing and current-location pickup; verified GPS fallback/manual edits at iPhone size and 11 regression checks (physical iPhone and Google map rendering remain unverified).
- [x] Correct the legacy core runtime entry and verify the alias regression.
- [x] Add an isolated Capacitor 5 iOS project, preserving Android dependencies.
- [x] Configure permissions, branding, and shared web-source build/sync commands.
- [x] Check compatibility rules and document Mac setup and remaining device checks.
- [x] Prevent iOS commands from falling back to Capacitor 8 and document recovery from missing CapApp-SPM.
- [x] Block pending and rejected drivers from seeing, accepting, or receiving job offers.
- [ ] Send every app notification by email; blocked until a sender domain is configured and verified.
- [x] Keep sharing the driver's position on a trip while Google Maps is open (Android notice + iPhone background location).
- [ ] Waits on the owner: Google Play foreground-service location declaration, and a real drive on both phones with Google Maps open.
- [x] Driver sees the customer's name and can call their real number after accepting a job.
- [x] New bookings appear on the admin page without pressing Refresh.
- [x] Admins only view bookings: the Complete and Cancel buttons are removed from the admin page.
- [x] Admin dashboard summarizes completed moves and platform fees by completion week.
- [x] Point swiftmuv.com and www.swiftmuv.com at the app in Porkbun DNS; both connected.
- [x] Unset www.swiftmuv.com as primary; swift-muv.lovable.app is primary again and both custom addresses serve the site with no forwarding, so installed phone apps keep their map address.
- [ ] Publish the project again so the hosting supplies a working map access for swiftmuv.com; a map built on the live custom domain still shows Google's "can't load correctly" panel while it renders streets on swift-muv.lovable.app.
- [x] Real driver payouts: drivers link a bank through Stripe, their share moves to their own Stripe account, and Withdraw pays their bank.
- [ ] Waits on the owner: Stripe Connect turned on in SwiftMuv's Stripe account, then one real driver setup and withdrawal; SwiftMuv payouts paused until the first driver's CA$1.60 has moved; new phone builds for the new Wallet.
- [x] Minimum withdrawal: the owner chose none.
## Driver recruitment flyers and video (Montreal, French and English)
- [x] Two flyer pictures without words: square from the website driver photo, tall from a new Montreal picture.
- [x] Make the approved square and tall flyers in French and English, with the original logo.
- [x] Prepare narrated French and English audio and a soundtrack draft for review.
- [ ] Create and inspect the approved six narrated videos (four individual flyers and two multi-image videos, French and English) with the Google Play download message; rendering is in progress.
- [ ] Create and inspect four new flyer versions with the Google Play download message; preserve the originals.
- [ ] Add the completed batch to the recruitment collection and deliver the files.
