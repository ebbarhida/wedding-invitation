/**
 * Konfigurasi Utama Template Undangan Pernikahan
 * ------------------------------------------------------------------
 * Ubah data di file ini untuk menyesuaikan nama mempelai, tanggal,
 * lokasi, kisah cinta, rekening, galeri, maupun opsi form RSVP.
 * Pada tahap akhir (integrasi database), konfigurasi ini juga dapat
 * dimuat secara dinamis dari database (Supabase / Firebase / API).
 */

export const INVITATION_CONFIG = {
  meta: {
    title: "The Wedding Of Ebbar & Hida",
    themeColor: "#1d1c19",
  },

  // Pengaturan koneksi data:
  // - mode: "local" -> simpan sementara di browser (localStorage)
  // - mode: "supabase" -> simpan ke database Supabase (siap GitHub Pages!)
  storage: {
    mode: "supabase",
    supabaseUrl: "https://jrnfdbfeispalkonhawl.supabase.co",
    supabaseAnonKey: "sb_publishable_KF89m5DKLR_5MPC9WI9fVg_YPPMf0Mk",
    storageKeyWishes: "undangan_nikah_wishes_v1",
    storageKeyGuests: "undangan_nikah_guests_v1",
    storageKeyDbOverride: "undangan_nikah_db_override_v1",
  },

  couple: {
    displayTitle: "Ebbar & Hida",
    weddingDateIso: "2026-12-06T08:00:00+08:00",
    weddingDateLabel: "Minggu, 6 Desember 2026",
    groom: {
      roleLabel: "The Groom",
      nickname: "Ebbar",
      fullName: "MAULANA AKBAR, S.Pd, Gr",
      parents: "Putra dari Bapak Hamdan (alm) & Ibu Hermaliyana (almh)",
      address: "Tapus",
      instagramHandle: "",
      instagramUrl: "",
      photo: "assets/images/lakian.jpeg",
    },
    bride: {
      roleLabel: "The Bride",
      nickname: "Hida",
      fullName: "MIFTAHUL HIDA, A.Md, MB",
      parents: "Putri pertama dari Bapak Fauzi Rahman & Ibu Hertina",
      address: "Pangkalan Sari",
      instagramHandle: "",
      instagramUrl: "",
      photo: "assets/images/binian.png",
    },
  },

  media: {
    coverPhoto: "assets/images/hero-cover.png",
    heroSlides: ["assets/images/hero-cover.png"],
    saveDatePhotoBack: "assets/images/badua2.png",
    saveDatePhotoFront: "assets/images/badua1.png",
    closingPhoto: "assets/images/hero-cover.png",
    // Isi dengan URL/path MP3 Anda (mis. "assets/audio/music.mp3").
    // Jika kosong, aplikasi memainkan melodi piano ambient halus via Web Audio.
    musicUrl: "assets/images/Seventeen - Menemukanmu.mp3",
    // Isi dengan URL embed YouTube (mis. "https://www.youtube.com/embed/VIDEO_ID")
    youtubeEmbedUrl: "",
    videoCaption: "Cuplikan Momen Prewedding — Ebbar & Hida",
  },

  greeting: {
    defaultGuestName: "Tamu Undangan",
    defaultWebMessage:
      "Merupakan kehormatan bagi kami apabila Anda berkenan hadir dan memberi doa restu.",
    arabicSalam: "السَّلاَمُ عَلَيْكُمْ وَرَحْمَةُ اللهِ وَبَرَكَاتُهُ",
    openingText:
      "Atas Rahmat Tuhan Yang Maha Esa, kami bermaksud mengundang Anda pada acara pernikahan kami. Merupakan suatu kehormatan dan kebahagiaan bagi kami sekeluarga, apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu pada:",
  },

  quote: {
    headingTop: "Save",
    headingBottom: "The Date",
    arabicVerse:
      "وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا لِّتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً ۚ إِنَّ فِي ذَٰلِكَ لَآيَاتٍ لِّقَوْمٍ يَتَفَكَّرُونَ",
    translation:
      "Di antara tanda-tanda (kebesaran)-Nya ialah bahwa Dia menciptakan pasangan-pasangan untukmu dari (jenis) dirimu sendiri agar kamu merasa tenteram kepadanya. Dia menjadikan di antaramu rasa cinta dan kasih sayang. Sesungguhnya pada yang demikian itu benar-benar terdapat tanda-tanda (kebesaran Allah) bagi kaum yang berpikir.",
    source: "- QS. Ar-Rum · Ayat 21 -",
  },

  events: {
    closingNote:
      "Besar harapan kami jika Bapak/Ibu/Sahabat/Saudara/i berkenan hadir pada acara ini. Atas perhatiannya, kami ucapkan terima kasih.",
    mapEmbedUrl:
      "https://www.google.com/maps?q=-2.480715,115.214621&z=16&output=embed",
    primaryMapUrl: "https://maps.app.goo.gl/D8KK6QS8paKeXbuL7",
    primaryMapLabel: "Jl. Alabio-Babirik, Pangkalan Sari, Simpang Empat",
    items: [
      {
        title: "AKAD PERNIKAHAN",
        date: "Rabu, 2 Desember 2026",
        time: "Pukul 08.30 WITA - 10:00 WITA",
        venue: "KUA Sungai Pandan",
        mapsUrl: "",
        calendarStart: "",
        calendarEnd: "",
      },
      {
        title: "RESEPSI PERNIKAHAN",
        date: "Minggu, 6 Desember 2026",
        time: "Pukul 08.00 WITA - selesai",
        venue:
          "Jl. Alabio-Babirik, Pangkalan Sari, Simpang Empat (dekat gapura Desa Banyu Tajun Dalam)",
        mapsUrl: "https://maps.app.goo.gl/D8KK6QS8paKeXbuL7",
        calendarStart: "20261206T080000",
        calendarEnd: "20261206T140000",
      },
    ],
  },

  gifts: {
    intro:
      "Doa restu Bapak/Ibu sekalian merupakan karunia yang sangat berarti bagi kami. Jika memberi adalah ungkapan tanda kasih, Bapak/Ibu dapat menyampaikan hadiah secara cashless melalui rekening di bawah ini.",
    toggleNote:
      "Klik tombol di bawah untuk menampilkan atau menyembunyikan daftar rekening digital.",
    accounts: [
      {
        bankCode: "BPD - KALSEL",
        bankName: "Bank Kalsel",
        accountNumber: "3202902277",
        accountHolder: "MAULANA AKBAR",
        accent: "#0c6b3d",
      },
      {
        bankCode: "BRI",
        bankName: "Bank Rakyat Indonesia",
        accountNumber: "014701052980501",
        accountHolder: "MAULANA AKBAR",
        accent: "#003d79",
      },
    ],
    protocolNotice:
      "Demi kenyamanan bersama, tamu undangan diharapkan menjaga ketertiban dan kebersihan selama acara berlangsung.",
  },

  rsvp: {
    heading: "Kehadiran",
    customFields: [
      {
        id: "relation",
        label: "Datang Sebagai / Kerabat",
        type: "select",
        options: [
          "Pilih Kategori",
          "Keluarga Mempelai Pria",
          "Keluarga Mempelai Wanita",
          "Sahabat / Rekan Kerja",
          "Tamu Umum",
        ],
      },
    ],
    initialWishes: [
      {
        id: "seed-1",
        name: "Bapak Hendrawan & Keluarga",
        attendance: "Hadir",
        guestsCount: 2,
        relation: "Sahabat / Rekan Kerja",
        message:
          "Selamat menempuh hidup baru Ebbar dan Hida. Semoga menjadi keluarga yang sakinah, mawaddah, warahmah selamanya.",
        createdAt: "2026-11-28T10:15:00+07:00",
      },
      {
        id: "seed-2",
        name: "Siti Rahmawati",
        attendance: "Hadir",
        guestsCount: 1,
        relation: "Keluarga Mempelai Wanita",
        message:
          "MasyaAllah, lancar terus sampai hari H ya Hida dan Ebbar! Tidak sabar ikut merayakan hari bahagia kalian.",
        createdAt: "2026-11-28T14:30:00+07:00",
      },
      {
        id: "seed-3",
        name: "Dimas Anggara",
        attendance: "Masih Ragu",
        guestsCount: 1,
        relation: "Sahabat / Rekan Kerja",
        message:
          "Selamat berbahagia bro Ebbar! Semoga dilancarkan semua persiapannya dan diberkahi rumah tangganya.",
        createdAt: "2026-11-29T09:05:00+07:00",
      },
      {
        id: "seed-4",
        name: "Keluarga Besar Ibu Dewi",
        attendance: "Hadir",
        guestsCount: 4,
        relation: "Keluarga Mempelai Wanita",
        message:
          "Doa terbaik selalu menyertai kedua mempelai. Semoga rukun, berkah, dan penuh cinta kasih hingga akhir hayat.",
        createdAt: "2026-11-29T18:45:00+07:00",
      },
    ],
  },

  gallery: [
    {
      src: "assets/images/galeri (1).png",
      caption: "Momen Kebersamaan I — Ebbar & Hida",
    },
    {
      src: "assets/images/galeri (2).png",
      caption: "Momen Kebersamaan II — Ebbar & Hida",
    },
    {
      src: "assets/images/galeri (3).png",
      caption: "Harmoni Cinta — Ebbar & Hida",
    },
    {
      src: "assets/images/galeri (4).png",
      caption: "Kasih & Doa — Ebbar & Hida",
    },
    {
      src: "assets/images/galeri (5).png",
      caption: "Melodi Kebersamaan — Ebbar & Hida",
    },
    {
      src: "assets/images/galeri (6).png",
      caption: "Tatap Penuh Syukur — Ebbar & Hida",
    },
  ],

  closing: {
    thankYouTitle: "Terima Kasih",
    subtitle:
      "Atas doa restu dan kehadirannya, kami yang berbahagia mengucapkan terima kasih.",
    credit: "Undangan Pernikahan Digital • Ebbar & Hida",
  },
};
