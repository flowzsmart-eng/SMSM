import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Download, Smartphone, Chrome, Share, Plus, Settings, Home, X } from 'lucide-react';

export function PWAInstallGuide() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2 bg-blue-50 border-blue-300 hover:bg-blue-100 text-blue-700">
          <Download className="h-4 w-4" />
          Install App
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-blue-600" />
            Panduan Install Aplikasi Android
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Introduction */}
          <Card className="border-blue-200 bg-blue-50">
            <CardContent className="pt-4">
              <div className="flex items-start gap-3">
                <div className="text-3xl">📱</div>
                <div>
                  <h3 className="font-semibold text-blue-900 mb-2">Install Smart Finance di Android</h3>
                  <p className="text-sm text-blue-800">
                    Akses aplikasi lebih mudah langsung dari home screen Android Anda. 
                    Tanpa perlu buka browser setiap kali!
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Method 1: Chrome Browser */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Chrome className="h-5 w-5 text-green-600" />
                Metode 1: Melalui Browser Chrome
                <Badge variant="default" className="bg-green-100 text-green-800">Termudah</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4">
                <div className="flex gap-3 p-3 bg-gray-50 rounded-lg">
                  <div className="bg-blue-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold flex-shrink-0">1</div>
                  <div>
                    <p className="font-medium">Buka aplikasi di Chrome</p>
                    <p className="text-sm text-gray-600">Pastikan Anda menggunakan browser Chrome di Android</p>
                  </div>
                </div>
                
                <div className="flex gap-3 p-3 bg-gray-50 rounded-lg">
                  <div className="bg-blue-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold flex-shrink-0">2</div>
                  <div>
                    <p className="font-medium">Cari notifikasi "Install App"</p>
                    <p className="text-sm text-gray-600">Popup akan muncul di bagian atas atau bawah layar</p>
                  </div>
                </div>
                
                <div className="flex gap-3 p-3 bg-gray-50 rounded-lg">
                  <div className="bg-blue-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold flex-shrink-0">3</div>
                  <div>
                    <p className="font-medium">Tap "Install" atau "Tambahkan"</p>
                    <p className="text-sm text-gray-600">Aplikasi akan ditambahkan ke home screen</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Method 2: Manual Method */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Settings className="h-5 w-5 text-blue-600" />
                Metode 2: Manual (Jika Popup Tidak Muncul)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4">
                <div className="flex gap-3 p-3 bg-gray-50 rounded-lg">
                  <div className="bg-green-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold flex-shrink-0">1</div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium">Tap menu Chrome</p>
                    <div className="flex flex-col gap-1">
                      <div className="w-1 h-1 bg-gray-600 rounded-full"></div>
                      <div className="w-1 h-1 bg-gray-600 rounded-full"></div>
                      <div className="w-1 h-1 bg-gray-600 rounded-full"></div>
                    </div>
                    <p className="text-sm text-gray-600">(3 titik vertikal)</p>
                  </div>
                </div>
                
                <div className="flex gap-3 p-3 bg-gray-50 rounded-lg">
                  <div className="bg-green-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold flex-shrink-0">2</div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium">Pilih "Add to Home screen"</p>
                    <Home className="h-4 w-4 text-gray-600" />
                  </div>
                </div>
                
                <div className="flex gap-3 p-3 bg-gray-50 rounded-lg">
                  <div className="bg-green-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold flex-shrink-0">3</div>
                  <div>
                    <p className="font-medium">Atur nama aplikasi</p>
                    <p className="text-sm text-gray-600">Bisa diganti sesuai keinginan, misalnya "Smart Finance"</p>
                  </div>
                </div>
                
                <div className="flex gap-3 p-3 bg-gray-50 rounded-lg">
                  <div className="bg-green-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold flex-shrink-0">4</div>
                  <div>
                    <p className="font-medium">Tap "Add" atau "Tambahkan"</p>
                    <p className="text-sm text-gray-600">Icon akan muncul di home screen Android</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Benefits */}
          <Card className="border-green-200 bg-green-50">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <span className="text-2xl">✨</span>
                Keuntungan Install Aplikasi
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>Akses cepat dari home screen</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>Tampilan fullscreen seperti aplikasi native</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>Tidak perlu buka browser terlebih dahulu</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>Data tersimpan offline untuk akses cepat</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>Icon kustom di home screen</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Troubleshooting */}
          <Card className="border-orange-200 bg-orange-50">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <span className="text-2xl">🔧</span>
                Troubleshooting
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="font-medium text-orange-900">Popup install tidak muncul?</p>
                <p className="text-orange-800">Coba refresh halaman atau gunakan metode manual.</p>
              </div>
              <div>
                <p className="font-medium text-orange-900">Tidak ada opsi "Add to Home screen"?</p>
                <p className="text-orange-800">Pastikan menggunakan Chrome terbaru. Update jika diperlukan.</p>
              </div>
              <div>
                <p className="font-medium text-orange-900">Icon tidak muncul di home screen?</p>
                <p className="text-orange-800">Cek di drawer aplikasi atau cari dengan nama "Smart Finance".</p>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-center pt-4">
            <Button onClick={() => setIsOpen(false)} className="w-full max-w-xs">
              <X className="h-4 w-4 mr-2" />
              Tutup Panduan
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}