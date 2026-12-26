# Beyond Worship for Windows

Beyond Worship is in early development. Try it on a normal day, with your own projector, before you use it in a service.

For Windows 10 and 11 on a normal (x64) computer.

## Download

- [Beyond-Worship-windows-x64-unsigned.exe](https://github.com/Gyimah3/beyond-the-heavens/releases/latest/download/Beyond-Worship-windows-x64-unsigned.exe)
- [SHA256SUMS.txt](https://github.com/Gyimah3/beyond-the-heavens/releases/latest/download/SHA256SUMS.txt), to check the download

[All versions and what changed](https://github.com/Gyimah3/beyond-the-heavens/releases)

## Install

The installer is **not signed yet**, so Windows warns about it.

1. Open the file you downloaded. If the browser holds it back, choose **Keep**.
2. Windows may say "Windows protected your PC". If you downloaded the file from this page, click **More info**, then **Run anyway**.
3. The app opens by itself. Later, find **Beyond Worship** in the Start menu.

## Check the download

This shows that the file arrived whole, and is the one in our release. In PowerShell, in your downloads folder:

```powershell
Get-FileHash .\Beyond-Worship-windows-x64-unsigned.exe -Algorithm SHA256
```

The long code must be the same as in `SHA256SUMS.txt`. Capital letters do not matter. If it is different, delete the file.

## Update or remove

To update, download and install again: your songs, services and settings stay. To remove the app, open **Settings → Apps**.
