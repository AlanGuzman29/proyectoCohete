# Servidor web local nativo en PowerShell (.NET HttpListener)
# Permite servir el simulador con soporte completo de ES6 Modules y modelos glTF
# Proyecto: Simulación y Telemetría de Cohete Orbital Reutilizable (Equipo 9)

param(
    [int]$Port = 8080,
    [string]$RootFolder = $PSScriptRoot
)

$listener = New-Object System.Net.HttpListener
$prefix = "http://127.0.0.1:$Port/"
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
    Write-Host "=======================================================================" -ForegroundColor Cyan
    Write-Host " Servidor Web Local del Simulador de Cohete Orbital (Equipo 9)" -ForegroundColor Yellow
    Write-Host " URL de Acceso: $prefix" -ForegroundColor Green
    Write-Host " Carpeta Raiz: $RootFolder" -ForegroundColor Gray
    Write-Host " Presione Ctrl+C para detener el servidor" -ForegroundColor DarkGray
    Write-Host "=======================================================================" -ForegroundColor Cyan

    $mimeTypes = @{
        ".html" = "text/html; charset=utf-8"
        ".htm"  = "text/html; charset=utf-8"
        ".js"   = "application/javascript; charset=utf-8"
        ".mjs"  = "application/javascript; charset=utf-8"
        ".css"  = "text/css; charset=utf-8"
        ".gltf" = "model/gltf+json"
        ".glb"  = "model/gltf-binary"
        ".svg"  = "image/svg+xml"
        ".json" = "application/json; charset=utf-8"
        ".png"  = "image/png"
        ".jpg"  = "image/jpeg"
        ".ico"  = "image/x-icon"
    }

    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        try {
            $urlPath = $request.Url.LocalPath.TrimStart('/')
            if ([string]::IsNullOrWhiteSpace($urlPath)) {
                $urlPath = "index.html"
            }

            $rootResolved = [System.IO.Path]::GetFullPath($RootFolder).TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
            $filePath = [System.IO.Path]::GetFullPath((Join-Path $RootFolder ($urlPath.Replace('/', [System.IO.Path]::DirectorySeparatorChar))))

            if (-not $filePath.StartsWith($rootResolved, [System.StringComparison]::OrdinalIgnoreCase)) {
                $response.StatusCode = 403
            } elseif (Test-Path $filePath -PathType Leaf) {
                $ext = [System.IO.Path]::GetExtension($filePath).ToLower()
                $mime = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }

                $response.StatusCode = 200
                $response.ContentType = $mime
                $response.AddHeader("Access-Control-Allow-Origin", "*")
                $response.AddHeader("Cache-Control", "no-cache, no-store, must-revalidate")

                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                $response.ContentLength64 = $bytes.Length
                $response.OutputStream.Write($bytes, 0, $bytes.Length)
            } else {
                $response.StatusCode = 404
                $errBytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $urlPath")
                $response.ContentLength64 = $errBytes.Length
                $response.OutputStream.Write($errBytes, 0, $errBytes.Length)
            }
        } catch {
            # Ignorar desconexiones abruptas del cliente para mantener el servidor activo
        } finally {
            try { $response.Close() } catch {}
        }
    }
}
finally {
    $listener.Stop()
    $listener.Close()
}
