# Servidor HTTP local leve em PowerShell (.NET TcpListener — nao requer admin, Node ou Python)
param(
  [int]$Port = 8080,
  [switch]$OpenBrowser
)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()

Write-Host ""
Write-Host "  FaunaLog rodando em: http://localhost:$Port/" -ForegroundColor Green
Write-Host "  Pressione Ctrl+C para encerrar." -ForegroundColor DarkGray
Write-Host ""

if ($OpenBrowser) {
  Start-Process "http://localhost:$Port/"
}

$mimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".webmanifest" = "application/manifest+json; charset=utf-8"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".png"  = "image/png"
  ".webp" = "image/webp"
  ".svg"  = "image/svg+xml"
  ".ico"  = "image/x-icon"
}

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)
      $requestLine = $reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($requestLine)) { $client.Close(); continue }

      # Consome headers restantes
      while ($true) {
        $line = $reader.ReadLine()
        if ([string]::IsNullOrEmpty($line)) { break }
      }

      $parts = $requestLine.Split(' ')
      $rawPath = if ($parts.Length -ge 2) { $parts[1] } else { '/' }
      $cleanPath = ($rawPath -split '\?')[0].TrimStart('/')
      if ([string]::IsNullOrWhiteSpace($cleanPath)) { $cleanPath = "index.html" }
      $cleanPath = [System.Uri]::UnescapeDataString($cleanPath).Replace('/', '\')
      $fullPath = [System.IO.Path]::GetFullPath((Join-Path $root $cleanPath))

      if ((Test-Path $fullPath -PathType Leaf) -and $fullPath.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) {
        $ext = [System.IO.Path]::GetExtension($fullPath).ToLower()
        $ctype = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
        $body = [System.IO.File]::ReadAllBytes($fullPath)
        $header = "HTTP/1.1 200 OK`r`nContent-Type: $ctype`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
      } else {
        $body = [System.Text.Encoding]::UTF8.GetBytes("404 - Arquivo nao encontrado")
        $header = "HTTP/1.1 404 Not Found`r`nContent-Type: text/plain; charset=utf-8`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
      }

      $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
      $stream.Write($headerBytes, 0, $headerBytes.Length)
      $stream.Write($body, 0, $body.Length)
      $stream.Flush()
    } catch {
      # Ignora desconexoes abruptas do navegador
    } finally {
      $client.Close()
    }
  }
} finally {
  $listener.Stop()
}
