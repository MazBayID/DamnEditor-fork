export const dictionaryEntries = [
  {
    "category": "HTML",
    "group": "Struktur dokumen",
    "name": "<!doctype html>",
    "description": "Mendeklarasikan dokumen sebagai HTML modern agar browser memakai mode standar.",
    "syntax": "<!doctype html>",
    "example": "<!doctype html>\n<html lang=\"id\">\n  ...\n</html>",
    "insert": "<!doctype html>\n<html lang=\"id\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  <title>Halaman Baru</title>\n</head>\n<body>\n  \n</body>\n</html>"
  },
  {
    "category": "HTML",
    "group": "Struktur dokumen",
    "name": "<head>",
    "description": "Menyimpan metadata dokumen, judul, stylesheet, dan informasi lain yang tidak tampil sebagai konten utama.",
    "syntax": "<head> ... </head>",
    "example": "<head>\n  <meta charset=\"UTF-8\">\n  <title>Judul Halaman</title>\n  <link rel=\"stylesheet\" href=\"style.css\">\n</head>"
  },
  {
    "category": "HTML",
    "group": "Struktur dokumen",
    "name": "<body>",
    "description": "Berisi seluruh konten dokumen yang ditampilkan kepada pengguna.",
    "syntax": "<body>konten</body>",
    "example": "<body>\n  <h1>Halo!</h1>\n  <p>Konten halaman.</p>\n</body>"
  },
  {
    "category": "HTML",
    "group": "Semantic",
    "name": "<header>",
    "description": "Area pengantar untuk halaman atau bagian, biasanya berisi judul, logo, atau navigasi.",
    "syntax": "<header> ... </header>",
    "example": "<header>\n  <h1>Nama Situs</h1>\n  <nav>...</nav>\n</header>"
  },
  {
    "category": "HTML",
    "group": "Semantic",
    "name": "<nav>",
    "description": "Menandai kelompok tautan navigasi utama atau sekunder.",
    "syntax": "<nav aria-label=\"Navigasi utama\"> ... </nav>",
    "example": "<nav aria-label=\"Navigasi utama\">\n  <a href=\"#home\">Beranda</a>\n  <a href=\"#about\">Tentang</a>\n</nav>"
  },
  {
    "category": "HTML",
    "group": "Semantic",
    "name": "<main>",
    "description": "Menandai konten utama yang unik pada halaman. Umumnya hanya satu elemen main yang terlihat.",
    "syntax": "<main> ... </main>",
    "example": "<main>\n  <h1>Artikel</h1>\n  <p>Isi utama.</p>\n</main>"
  },
  {
    "category": "HTML",
    "group": "Semantic",
    "name": "<section>",
    "description": "Mengelompokkan bagian tematik dokumen. Biasanya memiliki heading.",
    "syntax": "<section><h2>Judul</h2>...</section>",
    "example": "<section>\n  <h2>Layanan</h2>\n  <p>Deskripsi layanan.</p>\n</section>"
  },
  {
    "category": "HTML",
    "group": "Semantic",
    "name": "<article>",
    "description": "Konten mandiri yang masuk akal jika dipisahkan, seperti artikel, berita, atau posting.",
    "syntax": "<article> ... </article>",
    "example": "<article>\n  <h2>Judul Artikel</h2>\n  <p>Isi artikel.</p>\n</article>"
  },
  {
    "category": "HTML",
    "group": "Teks",
    "name": "Heading <h1>–<h6>",
    "description": "Membuat judul bertingkat. Gunakan urutan heading berdasarkan struktur, bukan sekadar ukuran visual.",
    "syntax": "<h1>Judul utama</h1> ... <h6>Subjudul tingkat enam</h6>",
    "example": "<h1>Judul Halaman</h1>\n<h2>Bagian</h2>\n<h3>Subbagian</h3>",
    "alternatives": [
      "<h1> sampai <h6>"
    ],
    "insert": "<h2>Judul Bagian</h2>"
  },
  {
    "category": "HTML",
    "group": "Teks",
    "name": "<p>",
    "description": "Membuat paragraf teks.",
    "syntax": "<p>Teks paragraf</p>",
    "example": "<p>Ini adalah sebuah paragraf.</p>"
  },
  {
    "category": "HTML",
    "group": "Tautan & media",
    "name": "<a>",
    "description": "Membuat hyperlink ke halaman, bagian dokumen, alamat email, atau tujuan lain.",
    "syntax": "<a href=\"URL\">teks tautan</a>",
    "example": "<a href=\"https://example.com\" target=\"_blank\" rel=\"noopener\">Kunjungi situs</a>",
    "alternatives": [
      "href=\"#bagian\" untuk anchor",
      "href=\"mailto:halo@example.com\" untuk email"
    ]
  },
  {
    "category": "HTML",
    "group": "Tautan & media",
    "name": "<img>",
    "description": "Menampilkan gambar. Atribut alt menjelaskan gambar untuk aksesibilitas dan saat gambar gagal dimuat.",
    "syntax": "<img src=\"gambar.jpg\" alt=\"Deskripsi\">",
    "example": "<img src=\"images/foto.jpg\" alt=\"Pemandangan gunung\" width=\"640\">"
  },
  {
    "category": "HTML",
    "group": "Tautan & media",
    "name": "<video>",
    "description": "Menyematkan pemutar video. controls menampilkan kontrol bawaan browser.",
    "syntax": "<video controls src=\"video.mp4\"></video>",
    "example": "<video controls width=\"640\" poster=\"cover.jpg\">\n  <source src=\"video.mp4\" type=\"video/mp4\">\n  Browser tidak mendukung video.\n</video>"
  },
  {
    "category": "HTML",
    "group": "Form",
    "name": "<form>",
    "description": "Mengelompokkan kontrol input untuk mengirim data. method dan action menentukan cara serta tujuan pengiriman.",
    "syntax": "<form action=\"/submit\" method=\"post\"> ... </form>",
    "example": "<form action=\"/submit\" method=\"post\">\n  <label for=\"nama\">Nama</label>\n  <input id=\"nama\" name=\"nama\" required>\n  <button type=\"submit\">Kirim</button>\n</form>"
  },
  {
    "category": "HTML",
    "group": "Form",
    "name": "<input>",
    "description": "Kontrol input satu baris. type menentukan jenis data atau kontrol yang ditampilkan.",
    "syntax": "<input type=\"text\" name=\"nama\">",
    "example": "<label for=\"email\">Email</label>\n<input id=\"email\" type=\"email\" name=\"email\" placeholder=\"nama@email.com\" required>",
    "alternatives": [
      "text",
      "email",
      "password",
      "number",
      "checkbox",
      "radio",
      "date",
      "color",
      "file"
    ]
  },
  {
    "category": "HTML",
    "group": "Form",
    "name": "<button>",
    "description": "Tombol interaktif. Di dalam form, tentukan type agar perilaku submit tidak terjadi tanpa sengaja.",
    "syntax": "<button type=\"button\">Klik</button>",
    "example": "<button type=\"button\" onclick=\"alert('Halo!')\">Klik saya</button>",
    "alternatives": [
      "button: aksi biasa",
      "submit: kirim form",
      "reset: reset form"
    ]
  },
  {
    "category": "CSS",
    "group": "Warna & tampilan",
    "name": "color",
    "description": "Mengatur warna teks elemen. Nilainya dapat berupa named color, HEX, RGB(A), atau HSL(A).",
    "syntax": "color: <color>;",
    "example": "p {\n  color: #334155;\n}",
    "alternatives": [
      "red",
      "transparent",
      "#334155",
      "rgb(51 65 85)",
      "hsl(215 25% 27%)"
    ]
  },
  {
    "category": "CSS",
    "group": "Warna & tampilan",
    "name": "background-color",
    "description": "Mengatur warna latar belakang elemen.",
    "syntax": "background-color: <color>;",
    "example": ".card {\n  background-color: #f1f5f9;\n}",
    "alternatives": [
      "transparent",
      "white",
      "#f1f5f9",
      "rgba(15, 23, 42, .08)"
    ]
  },
  {
    "category": "CSS",
    "group": "Ukuran & jarak",
    "name": "width / height",
    "description": "Mengatur lebar dan tinggi elemen. Persentase mengikuti containing block; unit viewport mengikuti ukuran layar.",
    "syntax": "width: <length-percentage>; height: <length-percentage>;",
    "example": ".panel {\n  width: 100%;\n  min-height: 240px;\n}",
    "alternatives": [
      "px",
      "%",
      "vw / vh",
      "rem / em",
      "auto",
      "min-content / max-content"
    ]
  },
  {
    "category": "CSS",
    "group": "Ukuran & jarak",
    "name": "margin",
    "description": "Mengatur ruang di luar border elemen. Auto dapat dipakai untuk pemusatan horizontal pada elemen blok berlebar tertentu.",
    "syntax": "margin: <top> <right> <bottom> <left>;",
    "example": ".container {\n  width: min(100% - 32px, 1100px);\n  margin: 0 auto;\n}",
    "alternatives": [
      "margin: 16px;",
      "margin: 8px 16px;",
      "margin-inline: auto;"
    ]
  },
  {
    "category": "CSS",
    "group": "Ukuran & jarak",
    "name": "padding",
    "description": "Mengatur ruang di dalam border, di antara konten dan tepi elemen.",
    "syntax": "padding: <top> <right> <bottom> <left>;",
    "example": ".card {\n  padding: 16px 20px;\n}",
    "alternatives": [
      "padding: 12px;",
      "padding: 8px 16px;",
      "padding-block / padding-inline"
    ]
  },
  {
    "category": "CSS",
    "group": "Ukuran & jarak",
    "name": "box-sizing",
    "description": "Menentukan apakah width dan height mencakup padding serta border.",
    "syntax": "box-sizing: content-box | border-box;",
    "example": "*, *::before, *::after {\n  box-sizing: border-box;\n}",
    "alternatives": [
      "content-box: ukuran hanya konten",
      "border-box: ukuran termasuk padding dan border"
    ]
  },
  {
    "category": "CSS",
    "group": "Layout",
    "name": "display",
    "description": "Menentukan model layout elemen dan bagaimana elemen berpartisipasi dalam alur dokumen.",
    "syntax": "display: <display-outside> <display-inside>;",
    "example": ".hidden { display: none; }\n.inline { display: inline; }\n.card { display: block; }",
    "alternatives": [
      "block",
      "inline",
      "inline-block",
      "flex",
      "grid",
      "none",
      "flow-root"
    ]
  },
  {
    "category": "CSS",
    "group": "Layout · Flexbox",
    "name": "display: flex",
    "description": "Mengaktifkan Flexbox untuk menyusun item dalam satu dimensi: baris atau kolom.",
    "syntax": "display: flex; flex-direction: row | column;",
    "example": ".row {\n  display: flex;\n  flex-direction: row;\n  gap: 12px;\n  align-items: center;\n}",
    "alternatives": [
      "row",
      "row-reverse",
      "column",
      "column-reverse"
    ]
  },
  {
    "category": "CSS",
    "group": "Layout · Flexbox",
    "name": "justify-content",
    "description": "Mengatur distribusi item pada sumbu utama flex atau grid container.",
    "syntax": "justify-content: flex-start | center | space-between | ...;",
    "example": ".toolbar {\n  display: flex;\n  justify-content: space-between;\n}",
    "alternatives": [
      "flex-start",
      "center",
      "flex-end",
      "space-between",
      "space-around",
      "space-evenly"
    ]
  },
  {
    "category": "CSS",
    "group": "Layout · Flexbox",
    "name": "align-items",
    "description": "Mengatur perataan item pada sumbu silang dalam flex container atau grid container.",
    "syntax": "align-items: stretch | center | flex-start | ...;",
    "example": ".toolbar {\n  display: flex;\n  align-items: center;\n}",
    "alternatives": [
      "stretch",
      "center",
      "flex-start",
      "flex-end",
      "baseline"
    ]
  },
  {
    "category": "CSS",
    "group": "Layout · Grid",
    "name": "display: grid",
    "description": "Mengaktifkan CSS Grid untuk tata letak dua dimensi berbasis baris dan kolom.",
    "syntax": "display: grid; grid-template-columns: ...;",
    "example": ".cards {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 16px;\n}",
    "alternatives": [
      "grid-template-columns",
      "grid-template-rows",
      "grid-template-areas",
      "gap"
    ]
  },
  {
    "category": "CSS",
    "group": "Layout · Grid",
    "name": "grid-template-columns",
    "description": "Menentukan jumlah dan ukuran kolom pada grid.",
    "syntax": "grid-template-columns: <track-list>;",
    "example": ".layout {\n  display: grid;\n  grid-template-columns: 240px 1fr;\n}",
    "alternatives": [
      "1fr 1fr",
      "repeat(3, 1fr)",
      "repeat(auto-fit, minmax(220px, 1fr))"
    ]
  },
  {
    "category": "CSS",
    "group": "Positioning",
    "name": "position",
    "description": "Menentukan metode penempatan elemen. top/right/bottom/left atau inset digunakan sesuai jenis positioning.",
    "syntax": "position: static | relative | absolute | fixed | sticky;",
    "example": ".badge {\n  position: absolute;\n  top: 8px;\n  right: 8px;\n}",
    "alternatives": [
      "static",
      "relative",
      "absolute",
      "fixed",
      "sticky"
    ]
  },
  {
    "category": "CSS",
    "group": "Tipografi",
    "name": "font-size",
    "description": "Mengatur ukuran huruf. rem biasanya lebih mudah diskalakan mengikuti ukuran font root.",
    "syntax": "font-size: <length-percentage>;",
    "example": "h1 {\n  font-size: 2rem;\n}",
    "alternatives": [
      "12px",
      "1rem",
      "1.25em",
      "clamp(1.5rem, 4vw, 3rem)"
    ]
  },
  {
    "category": "CSS",
    "group": "Tipografi",
    "name": "font-weight",
    "description": "Mengatur ketebalan huruf. Font harus menyediakan bobot yang dipilih agar hasilnya tepat.",
    "syntax": "font-weight: normal | bold | <number>;",
    "example": "strong {\n  font-weight: 700;\n}",
    "alternatives": [
      "100–900",
      "normal (400)",
      "bold (700)",
      "lighter",
      "bolder"
    ]
  },
  {
    "category": "CSS",
    "group": "Tipografi",
    "name": "text-align",
    "description": "Mengatur perataan teks inline di dalam elemen blok.",
    "syntax": "text-align: start | end | left | right | center | justify;",
    "example": "p {\n  text-align: justify;\n}",
    "alternatives": [
      "start",
      "end",
      "left",
      "right",
      "center",
      "justify"
    ]
  },
  {
    "category": "CSS",
    "group": "Responsive",
    "name": "@media",
    "description": "Menerapkan aturan CSS hanya ketika kondisi media terpenuhi, misalnya lebar layar tertentu.",
    "syntax": "@media (condition) { ... }",
    "example": "@media (max-width: 600px) {\n  .cards { grid-template-columns: 1fr; }\n}",
    "alternatives": [
      "max-width",
      "min-width",
      "orientation: portrait / landscape",
      "prefers-reduced-motion"
    ]
  },
  {
    "category": "CSS",
    "group": "Efek & animasi",
    "name": "border-radius",
    "description": "Membulatkan sudut border elemen.",
    "syntax": "border-radius: <length-percentage>;",
    "example": ".button {\n  border-radius: 999px;\n}",
    "alternatives": [
      "4px",
      "8px",
      "50%",
      "999px"
    ]
  },
  {
    "category": "CSS",
    "group": "Efek & animasi",
    "name": "box-shadow",
    "description": "Menambahkan bayangan di sekitar kotak elemen.",
    "syntax": "box-shadow: <offset-x> <offset-y> <blur> <spread> <color>;",
    "example": ".card {\n  box-shadow: 0 8px 24px rgb(0 0 0 / 12%);\n}",
    "alternatives": [
      "none",
      "0 2px 8px #0002",
      "inset 0 1px 2px #0002"
    ]
  },
  {
    "category": "CSS",
    "group": "Efek & animasi",
    "name": "transition",
    "description": "Menghaluskan perubahan nilai properti ketika nilai berubah.",
    "syntax": "transition: <property> <duration> <timing-function> <delay>;",
    "example": ".button {\n  transition: background-color 180ms ease, transform 180ms ease;\n}",
    "alternatives": [
      "ease",
      "linear",
      "ease-in",
      "ease-out",
      "ease-in-out",
      "cubic-bezier(...)"
    ]
  },
  {
    "category": "CSS",
    "group": "Efek & animasi",
    "name": "@keyframes",
    "description": "Mendefinisikan tahapan animasi yang kemudian dipanggil melalui properti animation.",
    "syntax": "@keyframes name { from { ... } to { ... } }",
    "example": "@keyframes fade-in {\n  from { opacity: 0; }\n  to { opacity: 1; }\n}\n.panel { animation: fade-in 300ms ease both; }",
    "alternatives": [
      "from / to",
      "0% sampai 100%",
      "animation-duration",
      "animation-iteration-count"
    ]
  },
  {
    "category": "JavaScript",
    "group": "Dasar",
    "name": "let / const",
    "description": "Mendeklarasikan variabel dengan cakupan blok. Gunakan const jika variabel tidak perlu di-assign ulang; let jika nilainya akan berubah.",
    "syntax": "const nama = nilai;\nlet jumlah = 0;",
    "example": "const nama = \"Zero\";\nlet skor = 0;\nskor += 10;",
    "alternatives": [
      "const: tidak dapat di-assign ulang",
      "let: dapat di-assign ulang",
      "var: gaya lama, hindari untuk kode baru"
    ]
  },
  {
    "category": "JavaScript",
    "group": "Dasar",
    "name": "Tipe data",
    "description": "Jenis nilai yang diproses JavaScript, seperti string, number, boolean, null, undefined, object, dan bigint.",
    "syntax": "typeof nilai",
    "example": "const nama = \"Neo\"; // string\nconst umur = 20; // number\nconst aktif = true; // boolean\nconsole.log(typeof nama);",
    "alternatives": [
      "string",
      "number",
      "boolean",
      "undefined",
      "object",
      "bigint",
      "symbol"
    ]
  },
  {
    "category": "JavaScript",
    "group": "Dasar",
    "name": "Operator",
    "description": "Simbol untuk operasi aritmetika, perbandingan, logika, dan assignment.",
    "syntax": "hasil = nilai1 operator nilai2;",
    "example": "const total = 10 + 5;\nconst cukup = total >= 10;\nconst tampil = cukup && true;",
    "alternatives": [
      "+ - * / % **",
      "=== !== > < >= <=",
      "&& || !",
      "= += -= *= /="
    ]
  },
  {
    "category": "JavaScript",
    "group": "Kontrol alur",
    "name": "if / else",
    "description": "Menjalankan blok kode berdasarkan kondisi bernilai truthy atau falsy.",
    "syntax": "if (condition) { ... } else { ... }",
    "example": "const nilai = 82;\nif (nilai >= 75) {\n  console.log(\"Lulus\");\n} else {\n  console.log(\"Belum lulus\");\n}",
    "alternatives": [
      "if",
      "else if",
      "else",
      "switch"
    ]
  },
  {
    "category": "JavaScript",
    "group": "Kontrol alur",
    "name": "for",
    "description": "Mengulang blok kode dengan inisialisasi, kondisi, dan perubahan nilai penghitung.",
    "syntax": "for (let i = 0; i < batas; i++) { ... }",
    "example": "for (let i = 0; i < 5; i++) {\n  console.log(i);\n}",
    "alternatives": [
      "for...of untuk nilai iterable",
      "for...in untuk key properti",
      "while saat kondisi menjadi penentu"
    ]
  },
  {
    "category": "JavaScript",
    "group": "Kontrol alur",
    "name": "while",
    "description": "Mengulang kode selama kondisi bernilai true. Pastikan kondisi dapat berubah agar tidak terjadi loop tanpa akhir.",
    "syntax": "while (condition) { ... }",
    "example": "let hitung = 0;\nwhile (hitung < 3) {\n  console.log(hitung);\n  hitung++;\n}"
  },
  {
    "category": "JavaScript",
    "group": "Data",
    "name": "Array",
    "description": "Struktur data berurutan yang menyimpan banyak nilai. Index dimulai dari 0.",
    "syntax": "const data = [nilai1, nilai2];",
    "example": "const buah = [\"apel\", \"mangga\", \"jeruk\"];\nconsole.log(buah[0]); // apel\nconsole.log(buah.length); // 3",
    "alternatives": [
      "push() menambah di akhir",
      "pop() menghapus akhir",
      "map() membuat array baru",
      "filter() menyaring",
      "forEach() menjalankan callback"
    ]
  },
  {
    "category": "JavaScript",
    "group": "Data",
    "name": "Object",
    "description": "Kumpulan pasangan key dan value untuk merepresentasikan data terstruktur.",
    "syntax": "const objek = { key: value };",
    "example": "const pengguna = {\n  nama: \"Zero\",\n  aktif: true\n};\nconsole.log(pengguna.nama);",
    "alternatives": [
      "objek.key",
      "objek[\"key\"]",
      "Object.keys(objek)",
      "Object.values(objek)"
    ]
  },
  {
    "category": "JavaScript",
    "group": "Fungsi",
    "name": "function",
    "description": "Membuat blok kode yang dapat dipanggil berulang kali dan menerima parameter.",
    "syntax": "function nama(parameter) { return hasil; }",
    "example": "function tambah(a, b) {\n  return a + b;\n}\nconsole.log(tambah(2, 3));",
    "alternatives": [
      "function declaration",
      "function expression",
      "arrow function: (a, b) => a + b"
    ]
  },
  {
    "category": "JavaScript",
    "group": "Fungsi",
    "name": "Arrow function",
    "description": "Sintaks ringkas untuk membuat fungsi. Nilai this tidak dibuat sendiri, melainkan diwarisi dari konteks luar.",
    "syntax": "const nama = (parameter) => ekspresi;",
    "example": "const kuadrat = angka => angka * angka;\nconsole.log(kuadrat(4));",
    "alternatives": [
      "() => nilai",
      "x => nilai",
      "(a, b) => { return a + b; }"
    ]
  },
  {
    "category": "JavaScript",
    "group": "DOM",
    "name": "querySelector()",
    "description": "Memilih elemen pertama yang cocok dengan CSS selector.",
    "syntax": "document.querySelector(selector)",
    "example": "const tombol = document.querySelector(\"#tombol\");\ntombol.textContent = \"Siap\";",
    "alternatives": [
      "querySelector() satu elemen",
      "querySelectorAll() semua elemen cocok",
      "getElementById() berdasarkan id"
    ]
  },
  {
    "category": "JavaScript",
    "group": "DOM",
    "name": "textContent / innerHTML",
    "description": "textContent membaca atau mengganti teks. innerHTML membaca atau mengganti markup HTML; jangan masukkan teks pengguna yang tidak dipercaya.",
    "syntax": "element.textContent = teks;",
    "example": "judul.textContent = \"Halo\";\n// innerHTML hanya untuk markup tepercaya\nkotak.innerHTML = \"<strong>Siap</strong>\";",
    "alternatives": [
      "textContent: teks biasa dan lebih aman",
      "innerHTML: memproses markup HTML"
    ]
  },
  {
    "category": "JavaScript",
    "group": "Event",
    "name": "addEventListener()",
    "description": "Mendaftarkan fungsi yang dijalankan saat event terjadi pada elemen.",
    "syntax": "target.addEventListener(event, callback);",
    "example": "tombol.addEventListener(\"click\", () => {\n  console.log(\"Tombol diklik\");\n});",
    "alternatives": [
      "click",
      "input",
      "change",
      "submit",
      "keydown",
      "pointerdown"
    ]
  },
  {
    "category": "JavaScript",
    "group": "Async",
    "name": "Promise",
    "description": "Objek yang mewakili hasil operasi asynchronous: pending, fulfilled, atau rejected.",
    "syntax": "promise.then(...).catch(...);",
    "example": "fetch(\"/data.json\")\n  .then(response => response.json())\n  .then(data => console.log(data))\n  .catch(error => console.error(error));",
    "alternatives": [
      "then() untuk hasil sukses",
      "catch() untuk error",
      "finally() untuk langkah akhir"
    ]
  },
  {
    "category": "JavaScript",
    "group": "Async",
    "name": "async / await",
    "description": "Membuat alur asynchronous lebih mudah dibaca. await menunggu Promise di dalam fungsi async.",
    "syntax": "async function nama() { const hasil = await promise; }",
    "example": "async function ambilData() {\n  try {\n    const response = await fetch(\"/data.json\");\n    const data = await response.json();\n    console.log(data);\n  } catch (error) {\n    console.error(error);\n  }\n}",
    "alternatives": [
      "try/catch untuk penanganan error",
      "Promise.then() sebagai alternatif"
    ]
  },
  {
    "category": "JavaScript",
    "group": "Debugging",
    "name": "console",
    "description": "Menampilkan informasi diagnostik di console developer. Berguna untuk memeriksa nilai dan alur program.",
    "syntax": "console.log(value);",
    "example": "console.log(\"Nilai:\", nilai);\nconsole.warn(\"Peringatan\");\nconsole.error(\"Terjadi kesalahan\");",
    "alternatives": [
      "log()",
      "info()",
      "warn()",
      "error()",
      "table()",
      "group()"
    ]
  }
];

export const namedColors = {
  "aliceblue": "#F0F8FF",
  "antiquewhite": "#FAEBD7",
  "aqua": "#00FFFF",
  "aquamarine": "#7FFFD4",
  "azure": "#F0FFFF",
  "beige": "#F5F5DC",
  "bisque": "#FFE4C4",
  "black": "#000000",
  "blanchedalmond": "#FFEBCD",
  "blue": "#0000FF",
  "blueviolet": "#8A2BE2",
  "brown": "#A52A2A",
  "burlywood": "#DEB887",
  "cadetblue": "#5F9EA0",
  "chartreuse": "#7FFF00",
  "chocolate": "#D2691E",
  "coral": "#FF7F50",
  "cornflowerblue": "#6495ED",
  "cornsilk": "#FFF8DC",
  "crimson": "#DC143C",
  "cyan": "#00FFFF",
  "darkblue": "#00008B",
  "darkcyan": "#008B8B",
  "darkgoldenrod": "#B8860B",
  "darkgray": "#A9A9A9",
  "darkgreen": "#006400",
  "darkgrey": "#A9A9A9",
  "darkkhaki": "#BDB76B",
  "darkmagenta": "#8B008B",
  "darkolivegreen": "#556B2F",
  "darkorange": "#FF8C00",
  "darkorchid": "#9932CC",
  "darkred": "#8B0000",
  "darksalmon": "#E9967A",
  "darkseagreen": "#8FBC8F",
  "darkslateblue": "#483D8B",
  "darkslategray": "#2F4F4F",
  "darkslategrey": "#2F4F4F",
  "darkturquoise": "#00CED1",
  "darkviolet": "#9400D3",
  "deeppink": "#FF1493",
  "deepskyblue": "#00BFFF",
  "dimgray": "#696969",
  "dimgrey": "#696969",
  "dodgerblue": "#1E90FF",
  "firebrick": "#B22222",
  "floralwhite": "#FFFAF0",
  "forestgreen": "#228B22",
  "fuchsia": "#FF00FF",
  "gainsboro": "#DCDCDC",
  "ghostwhite": "#F8F8FF",
  "gold": "#FFD700",
  "goldenrod": "#DAA520",
  "gray": "#808080",
  "green": "#008000",
  "greenyellow": "#ADFF2F",
  "grey": "#808080",
  "honeydew": "#F0FFF0",
  "hotpink": "#FF69B4",
  "indianred": "#CD5C5C",
  "indigo": "#4B0082",
  "ivory": "#FFFFF0",
  "khaki": "#F0E68C",
  "lavender": "#E6E6FA",
  "lavenderblush": "#FFF0F5",
  "lawngreen": "#7CFC00",
  "lemonchiffon": "#FFFACD",
  "lightblue": "#ADD8E6",
  "lightcoral": "#F08080",
  "lightcyan": "#E0FFFF",
  "lightgoldenrodyellow": "#FAFAD2",
  "lightgray": "#D3D3D3",
  "lightgreen": "#90EE90",
  "lightgrey": "#D3D3D3",
  "lightpink": "#FFB6C1",
  "lightsalmon": "#FFA07A",
  "lightseagreen": "#20B2AA",
  "lightskyblue": "#87CEFA",
  "lightslategray": "#778899",
  "lightslategrey": "#778899",
  "lightsteelblue": "#B0C4DE",
  "lightyellow": "#FFFFE0",
  "lime": "#00FF00",
  "limegreen": "#32CD32",
  "linen": "#FAF0E6",
  "magenta": "#FF00FF",
  "maroon": "#800000",
  "mediumaquamarine": "#66CDAA",
  "mediumblue": "#0000CD",
  "mediumorchid": "#BA55D3",
  "mediumpurple": "#9370DB",
  "mediumseagreen": "#3CB371",
  "mediumslateblue": "#7B68EE",
  "mediumspringgreen": "#00FA9A",
  "mediumturquoise": "#48D1CC",
  "mediumvioletred": "#C71585",
  "midnightblue": "#191970",
  "mintcream": "#F5FFFA",
  "mistyrose": "#FFE4E1",
  "moccasin": "#FFE4B5",
  "navajowhite": "#FFDEAD",
  "navy": "#000080",
  "oldlace": "#FDF5E6",
  "olive": "#808000",
  "olivedrab": "#6B8E23",
  "orange": "#FFA500",
  "orangered": "#FF4500",
  "orchid": "#DA70D6",
  "palegoldenrod": "#EEE8AA",
  "palegreen": "#98FB98",
  "paleturquoise": "#AFEEEE",
  "palevioletred": "#DB7093",
  "papayawhip": "#FFEFD5",
  "peachpuff": "#FFDAB9",
  "peru": "#CD853F",
  "pink": "#FFC0CB",
  "plum": "#DDA0DD",
  "powderblue": "#B0E0E6",
  "purple": "#800080",
  "rebeccapurple": "#663399",
  "red": "#FF0000",
  "rosybrown": "#BC8F8F",
  "royalblue": "#4169E1",
  "saddlebrown": "#8B4513",
  "salmon": "#FA8072",
  "sandybrown": "#F4A460",
  "seagreen": "#2E8B57",
  "seashell": "#FFF5EE",
  "sienna": "#A0522D",
  "silver": "#C0C0C0",
  "skyblue": "#87CEEB",
  "slateblue": "#6A5ACD",
  "slategray": "#708090",
  "slategrey": "#708090",
  "snow": "#FFFAFA",
  "springgreen": "#00FF7F",
  "steelblue": "#4682B4",
  "tan": "#D2B48C",
  "teal": "#008080",
  "thistle": "#D8BFD8",
  "tomato": "#FF6347",
  "turquoise": "#40E0D0",
  "violet": "#EE82EE",
  "wheat": "#F5DEB3",
  "white": "#FFFFFF",
  "whitesmoke": "#F5F5F5",
  "yellow": "#FFFF00",
  "yellowgreen": "#9ACD32"
};
