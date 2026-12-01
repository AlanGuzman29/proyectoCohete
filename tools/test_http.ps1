# Prueba de servidor HTTP en el mismo comando (Regla 8 del sandbox)
$port = 8899
$rootFolder = "C:\Users\joaki\.gemini\antigravity\scratch\proyecto-cohete-orbital"

$listener = New-Object System.Net.HttpListener
$prefix = "http://127.0.0.1:$port/"
$listener.Prefixes.Add($prefix)
$listener.Start()

$asyncResult = $listener.BeginGetContext({
    param($ar)
    try {
        $l = $ar.AsyncState
        $ctx = $l.EndGetContext($ar)
        $ctx.Response.StatusCode = 200
        $bytes = [System.Text.Encoding]::UTF8.GetBytes("HTTP SERVER TEST OK")
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
        $ctx.Response.Close()
    } catch {}
}, $listener)

try {
    $resp = Invoke-WebRequest -Uri "$prefix" -UseBasicParsing -TimeoutSec 3
    Write-Host "HTTP Listener Status: $($resp.StatusCode) - $($resp.Content)" -ForegroundColor Green
} finally {
    $listener.Stop()
    $listener.Close()
}
