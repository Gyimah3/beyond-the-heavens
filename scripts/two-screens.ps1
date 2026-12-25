# Adds a virtual second monitor to a Windows test machine. For throwaway CI machines only: it
# installs a display driver and trusts its publisher. The driver is not part of our app.
$ErrorActionPreference = "Stop"
$work = New-Item -ItemType Directory -Force "$env:RUNNER_TEMP\virtual-display"

function Get-Checked($url, $sha256, $name) {
  $file = "$work\$name.zip"
  Invoke-WebRequest $url -OutFile $file
  $actual = (Get-FileHash $file -Algorithm SHA256).Hash
  if ($actual -ne $sha256) { throw "$name is not the file we expect: $actual" }
  Expand-Archive $file "$work\$name" -Force
}

# https://github.com/VirtualDrivers/Virtual-Display-Driver (MIT)
Get-Checked "https://github.com/VirtualDrivers/Virtual-Display-Driver/releases/download/26.12.3/VirtualDisplayDriver-x64.Driver.Only.zip" "9238068c6288e05445381e7bfb111d71e1a554d44f5f9293d5156d181c83c066" "driver"
# https://github.com/nefarius/nefcon (MIT), creates the device that the driver belongs to
Get-Checked "https://github.com/nefarius/nefcon/releases/download/v1.21.1/nefcon_v1.21.1.zip" "28292f4b1417484db6ad23c47ffc18ea99d3de3bdb3bbbe60c8ed11703a3780a" "nefcon"

Get-ChildItem $work -Recurse -File | ForEach-Object { Write-Host $_.FullName }
$inf = Get-ChildItem "$work\driver" -Recurse -Filter "*.inf" | Select-Object -First 1
$cat = Get-ChildItem "$work\driver" -Recurse -Filter "*.cat" | Select-Object -First 1
$nefcon = Get-ChildItem "$work\nefcon" -Recurse -Filter "nefconc.exe" | Where-Object FullName -match "x64" | Select-Object -First 1

$signature = Get-AuthenticodeSignature $cat.FullName
Write-Host "Driver signature: $($signature.Status), $($signature.SignerCertificate.Subject)"
if ($signature.Status -ne "Valid") { throw "The driver is not signed properly" }
$store = [System.Security.Cryptography.X509Certificates.X509Store]::new("TrustedPublisher", "LocalMachine")
$store.Open("ReadWrite")
$store.Add($signature.SignerCertificate)
$store.Close()

# The driver reads its settings here.
$settings = Get-ChildItem "$work\driver" -Recurse -Filter "vdd_settings.xml" | Select-Object -First 1
New-Item -ItemType Directory -Force "C:\VirtualDisplayDriver" | Out-Null
if ($settings) { Copy-Item $settings.FullName "C:\VirtualDisplayDriver\" }

& $nefcon.FullName --create-device-node --hardware-id "Root\MttVDD" --class-name Display --class-guid "4d36e968-e325-11ce-bfc1-08002be10318"
pnputil /add-driver $inf.FullName /install
Start-Sleep 5
DisplaySwitch.exe /extend
Start-Sleep 5

Get-PnpDevice -Class Display, Monitor -ErrorAction SilentlyContinue | Format-Table Status, FriendlyName, InstanceId -AutoSize | Out-String -Width 200 | Write-Host
Add-Type -AssemblyName System.Windows.Forms
$screens = [System.Windows.Forms.Screen]::AllScreens
$screens | ForEach-Object { Write-Host "$($_.DeviceName) $($_.Bounds) primary=$($_.Primary)" }
if ($screens.Count -lt 2) { throw "Windows still sees only one screen" }
