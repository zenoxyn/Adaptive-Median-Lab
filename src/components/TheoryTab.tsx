export function TheoryTab() {
  return (
    <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-2">
      <article className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">1. Salt &amp; Pepper Impulse Noise</h2>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
          Noise impulsif menggantikan sebagian piksel citra secara acak dengan nilai intensitas ekstrem{' '}
          <strong className="font-semibold text-slate-900">0 (pepper / hitam)</strong> atau{' '}
          <strong className="font-semibold text-slate-900">255 (salt / putih)</strong>. Pada densitas tinggi
          (≥ 40%), hampir separuh piksel citra rusak sehingga filter linear seperti rata-rata (mean filter) justru
          mengaburkan seluruh citra.
        </p>
      </article>

      <article className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">2. Standard Median Filter (SMF)</h2>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
          Mengganti <strong className="font-semibold text-slate-900">seluruh piksel</strong> dengan nilai median dari
          jendela berukuran tetap (misalnya 3×3). Meskipun cepat, SMF memiliki dua keterbatasan utama:
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
          <li>Piksel bersih ikut ditimpa nilai median sehingga tepi dan detail halus sedikit memudar.</li>
          <li>
            Pada noise tinggi (≥ 40%), jendela 3×3 kerap didominasi piksel 0 atau 255 sehingga bintik noise tetap lolos.
          </li>
        </ul>
      </article>

      <article className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">
          3. Adaptive Median Filter (Gonzalez &amp; Woods)
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
          AMF memperluas ukuran jendela secara dinamis dari 3×3 hingga batas{' '}
          <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">Smax</code> melalui dua tahap:
        </p>
        <div className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800">
          <div>
            <span className="font-semibold text-cyan-800">Stage A:</span>{' '}
            <span>A1 = Zmed - Zmin, A2 = Zmed - Zmax</span>
            <p className="mt-0.5 font-sans text-xs text-slate-600">
              Jika <code>Zmin &lt; Zmed &lt; Zmax</code>, median bukan noise → lanjut ke Stage B. Jika masih noise, perbesar jendela (+2) hingga <code>Smax</code>.
            </p>
          </div>
          <div className="border-t border-slate-200 pt-3">
            <span className="font-semibold text-cyan-800">Stage B:</span>{' '}
            <span>B1 = Zxy - Zmin, B2 = Zxy - Zmax</span>
            <p className="mt-0.5 font-sans text-xs text-slate-600">
              Jika <code>Zmin &lt; Zxy &lt; Zmax</code>, piksel pusat bersih → <strong>pertahankan Zxy asli</strong>. Jika rusak → ganti dengan <code>Zmed</code>.
            </p>
          </div>
        </div>
      </article>

      <article className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">4. Metrik Evaluasi &amp; Deploy Vercel</h2>
        <ul className="mt-2.5 space-y-2 text-sm leading-relaxed text-slate-700">
          <li>
            <strong className="font-semibold text-slate-900">MSE (Mean Squared Error):</strong> Rata-rata kuadrat
            selisih intensitas citra asli terhadap citra terfilter. Semakin kecil semakin akurat.
          </li>
          <li>
            <strong className="font-semibold text-slate-900">PSNR (dB):</strong>{' '}
            <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
              10 · log10(255² / MSE)
            </code>
            . Semakin tinggi nilai dB, semakin baik kualitas rekonstruksi citra.
          </li>
          <li className="border-t border-slate-100 pt-2">
            <strong className="font-semibold text-slate-900">Siap Hosting Vercel:</strong> Seluruh pemrosesan citra
            berjalan 100% di browser menggunakan <code className="font-mono text-xs">Uint8Array</code> &amp; Canvas 2D
            dengan konfigurasi <code className="font-mono text-xs">vercel.json</code> (<code className="font-mono text-xs">npm run build</code> → <code className="font-mono text-xs">dist/</code>), tanpa batas ukuran atau timeout fungsi Python serverless.
          </li>
        </ul>
      </article>
    </div>
  );
}
