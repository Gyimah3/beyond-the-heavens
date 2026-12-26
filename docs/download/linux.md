# Beyond Worship for Linux

Beyond Worship is in early development. Try it on a normal day, with your own projector, before you use it in a service.

For normal (x86-64) computers.

## Download

- Ubuntu and Debian: [Beyond-Worship-linux-amd64-unsigned.deb](https://github.com/Gyimah3/beyond-the-heavens/releases/latest/download/Beyond-Worship-linux-amd64-unsigned.deb)
- Other systems: [Beyond-Worship-linux-x86_64-unsigned.AppImage](https://github.com/Gyimah3/beyond-the-heavens/releases/latest/download/Beyond-Worship-linux-x86_64-unsigned.AppImage)
- [SHA256SUMS.txt](https://github.com/Gyimah3/beyond-the-heavens/releases/latest/download/SHA256SUMS.txt), to check the download

[All versions and what changed](https://github.com/Gyimah3/beyond-the-heavens/releases)

## Install

On Ubuntu and Debian, in your downloads folder:

```sh
sudo apt install ./Beyond-Worship-linux-amd64-unsigned.deb
```

On other systems:

```sh
chmod +x Beyond-Worship-linux-x86_64-unsigned.AppImage
./Beyond-Worship-linux-x86_64-unsigned.AppImage
```

The AppImage needs FUSE 2, which some new systems no longer include. On Ubuntu, use the `.deb`.

## Check the download

This shows that the file arrived whole, and is the one in our release. In your downloads folder:

```sh
sha256sum --check --ignore-missing SHA256SUMS.txt
```

It must print `OK` for your file. If it does not, delete the file.

## Update or remove

To update, download and install again: your songs, services and settings stay. To remove the `.deb`, run `sudo apt remove beyond-worship`. An AppImage is one file that you delete.
