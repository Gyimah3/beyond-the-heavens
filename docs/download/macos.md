# Beyond Worship for Mac

Beyond Worship is in early development. Try it on a normal day, with your own projector, before you use it in a service.

For macOS 13 or newer.

## Download

- Apple chip (M1 and later): [Beyond-Worship-mac-arm64-unsigned.dmg](https://github.com/Gyimah3/beyond-the-heavens/releases/latest/download/Beyond-Worship-mac-arm64-unsigned.dmg)
- Intel: [Beyond-Worship-mac-x64-unsigned.dmg](https://github.com/Gyimah3/beyond-the-heavens/releases/latest/download/Beyond-Worship-mac-x64-unsigned.dmg)
- [SHA256SUMS.txt](https://github.com/Gyimah3/beyond-the-heavens/releases/latest/download/SHA256SUMS.txt), to check the download

To see which one you have, open the Apple menu and choose **About This Mac**.

[All versions and what changed](https://github.com/Gyimah3/beyond-the-heavens/releases)

## Install

The app is **not signed by Apple yet**, so the Mac stops it the first time.

1. Open the `.dmg` and drag **Beyond Worship** to **Applications**.
2. Open Beyond Worship. The Mac says that Apple could not verify it. Click **Done**, not Move to Trash.
3. If you downloaded the file from this page, open **System Settings → Privacy & Security**, scroll to **Security** and click **Open Anyway**. Enter your password.
4. Click **Open Anyway** once more. After this, the app opens as any other.

On macOS 14 or 13: hold Control, click the app in Applications, choose **Open**, then **Open** again.

## Check the download

This shows that the file arrived whole, and is the one in our release. In Terminal, in your downloads folder:

```sh
shasum -a 256 -c --ignore-missing SHA256SUMS.txt
```

It must print `OK` for your file. If it does not, delete the file.

## Update or remove

To update, download again and replace the app in Applications: your songs, services and settings stay. A new version has to be allowed once more, as above. To remove the app, drag it to the Trash.
