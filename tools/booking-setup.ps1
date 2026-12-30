# Windows-only local setup. Never send form values to the console or web root.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing, System.Security
[System.Windows.Forms.Application]::EnableVisualStyles()
$directory = Join-Path $env:LOCALAPPDATA 'PelitParkHotel'
$destination = Join-Path $directory 'booking.dat'
$window = New-Object Windows.Forms.Form
$window.Text = 'Pelit Park Hotel  |  Booking API'
$window.ClientSize = New-Object Drawing.Size(520, 535)
$window.StartPosition = 'CenterScreen'
$window.FormBorderStyle = 'FixedDialog'
$window.MaximizeBox = $false
$window.BackColor = [Drawing.Color]::FromArgb(250, 249, 245)
$window.ForeColor = [Drawing.Color]::FromArgb(16, 40, 51)
$window.Font = New-Object Drawing.Font('Segoe UI', 11)
$window.AutoScaleMode = 'Dpi'
function Add-BookingControl($type, $y, $height, $label) {
    $item = New-Object "Windows.Forms.$type"
    $item.SetBounds(28, $y, 464, $height)
    $item.Text = $label
    $window.Controls.Add($item)
    return $item
}
$heading = Add-BookingControl 'Label' 22 38 'Pelit Park Hotel  /  Booking API'
$heading.Font = New-Object Drawing.Font('Segoe UI', 16, [Drawing.FontStyle]::Bold)
$subtitle = Add-BookingControl 'Label' 64 46 'الحفظ مشفّر على هذا الجهاز فقط بحساب Windows الحالي. لا تُرسَل البيانات عند الحفظ.'
$subtitle.RightToLeft = 'Yes'
$methods = Add-BookingControl 'ComboBox' 120 32 ''
$methods.DropDownStyle = 'DropDownList'
$methods.Items.AddRange(@('ElektraWeb  /  API Key', 'ElektraWeb  /  Hotel user + password', 'ElektraWeb  /  Login token', 'Other provider  /  API key'))
$hotelCaption = Add-BookingControl 'Label' 167 25 'Hotel ID'
$hotelId = Add-BookingControl 'TextBox' 194 31 '30560'
$codeCaption = Add-BookingControl 'Label' 236 25 'User code'
$userCode = Add-BookingControl 'TextBox' 263 31 ''
$keyCaption = Add-BookingControl 'Label' 305 25 'API Key'
$secret = Add-BookingControl 'TextBox' 332 31 ''
$secret.UseSystemPasswordChar = $true
$secret.MaxLength = 12000
$status = Add-BookingControl 'Label' 381 55 ''
$status.RightToLeft = 'Yes'
$save = Add-BookingControl 'Button' 451 52 'حفظ على الجهاز'
$save.FlatStyle = 'Flat'
$save.BackColor = $window.ForeColor
$save.ForeColor = [Drawing.Color]::White
$save.Cursor = [Windows.Forms.Cursors]::Hand
$window.AcceptButton = $save
$methods.Add_SelectedIndexChanged({
    $mode = $methods.SelectedIndex
    $userCode.Visible = $codeCaption.Visible = $mode -in @(1,3)
    $codeCaption.Text = if ($mode -eq 3) { 'Provider name' } else { 'User code' }
    $keyCaption.Text = @('API Key', 'Password', 'Login token', 'API Key')[$mode]
    $hotelCaption.Text = if ($mode -eq 3) { 'Hotel ID (optional)' } else { 'Hotel ID' }
    $status.Text = if ($mode -eq 3) { 'لن يُستخدم المفتاح قبل تحديد طريقة الربط.' } else { 'تأكد من رقم الفندق، ثم أدخل بيانات Booking API الخاصة بالفندق.' }
})
$methods.SelectedIndex = 0
$save.Add_Click({
    $mode = $methods.SelectedIndex
    if (-not $secret.Text.Trim() -or ($mode -ne 3 -and $hotelId.Text -notmatch '^[1-9][0-9]{0,8}$') -or ($userCode.Visible -and -not $userCode.Text.Trim())) {
        $status.Text = 'أكمل الحقول المطلوبة وتأكد من رقم الفندق.'
        return
    }
    if ((Test-Path -LiteralPath $destination) -and [Windows.Forms.MessageBox]::Show($window, 'استبدال بيانات الربط المحفوظة مسبقًا؟', 'Booking API', 'YesNo') -ne 'Yes') { return }
    try {
        $record = @{
            mode = @('key', 'user', 'token', 'other')[$mode]
            hotel = $hotelId.Text.Trim()
            code = if ($userCode.Visible) { $userCode.Text.Trim() } else { '' }
            secret = if ($mode -eq 1) { $secret.Text } else { $secret.Text.Trim() }
        }
        $plain = [Text.Encoding]::UTF8.GetBytes(($record | ConvertTo-Json -Compress))
        $protected = [Security.Cryptography.ProtectedData]::Protect($plain, $null, 'CurrentUser')
        [Array]::Clear($plain, 0, $plain.Length)
        [void][IO.Directory]::CreateDirectory($directory)
        [IO.File]::WriteAllBytes($destination, $protected)
        $secret.Clear()
        $window.DialogResult = 'OK'
    } catch {
        $status.Text = 'تعذّر الحفظ المشفّر. لم يتم إرسال البيانات.'
    }
})
$window.Add_Shown({ $window.Activate(); [void]$secret.Focus() })
try {
    if ($window.ShowDialog() -eq 'OK') { Write-Output 'Booking settings saved locally.' }
} finally {
    $window.Dispose()
}
