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
    weddingDateIso: "2026-12-06T08:00:00+07:00",
    weddingDateLabel: "Minggu, 6 Desember 2026",
    groom: {
      roleLabel: "The Groom",
      nickname: "Ebbar",
      fullName: "Ebbar",
      parents: "Putra pertama dari Bapak Hendra Wijaya & Ibu Ratna Sari",
      address: "Jakarta Selatan",
      instagramHandle: "ebbar",
      instagramUrl: "https://instagram.com/ebbar",
      photo: "assets/images/groom-portrait.jpg",
    },
    bride: {
      roleLabel: "The Bride",
      nickname: "Hida",
      fullName: "Hida",
      parents: "Putri kedua dari Bapak Bambang Sutrisno & Ibu Dewi Lestari",
      address: "Bandung",
      instagramHandle: "hida",
      instagramUrl: "https://instagram.com/hida",
      photo: "assets/images/bride-portrait.jpg",
    },
  },

  media: {
    coverPhoto: "assets/images/hero-cover.png",
    heroSlides: [
      "assets/images/couple-outdoor.jpg",
      "assets/images/hero-cover.png",
    ],
    saveDatePhotoBack: "assets/images/couple-outdoor.jpg",
    saveDatePhotoFront: "assets/images/hero-cover.png",
    closingPhoto: "assets/images/hero-cover.png",
    // Isi dengan URL/path MP3 Anda (mis. "assets/audio/music.mp3").
    // Jika kosong, aplikasi memainkan melodi piano ambient halus via Web Audio.
    musicUrl: "",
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
      "https://www.google.com/maps?q=Balai+Samudera+Kelapa+Gading+Jakarta&output=embed",
    primaryMapUrl: "https://maps.google.com/?q=Balai+Samudera+Jakarta",
    primaryMapLabel: "Balai Samudera, Kelapa Gading, Jakarta Utara",
    items: [
      {
        title: "AKAD PERNIKAHAN",
        date: "Minggu, 6 Desember 2026",
        time: "Pukul 08.00 WIB - 10.00 WIB",
        venue: "Masjid Baitussalam, Jakarta Selatan",
        mapsUrl: "https://maps.google.com/?q=Jakarta+Selatan",
        calendarStart: "20261206T080000",
        calendarEnd: "20261206T100000",
      },
      {
        title: "RESEPSI PERNIKAHAN",
        date: "Minggu, 6 Desember 2026",
        time: "Pukul 11.00 WIB - 14.00 WIB",
        venue: "Balai Samudera, Kelapa Gading, Jakarta Utara",
        mapsUrl: "https://maps.google.com/?q=Balai+Samudera+Jakarta",
        calendarStart: "20261206T110000",
        calendarEnd: "20261206T140000",
      },
      {
        title: "RAMAH TAMAH KELUARGA",
        date: "Minggu, 6 Desember 2026",
        time: "Pukul 19.00 WIB - Selesai",
        venue: "The Hermitage Lounge, Menteng, Jakarta Pusat",
        mapsUrl: "https://maps.google.com/?q=Menteng+Jakarta+Pusat",
        calendarStart: "20261206T190000",
        calendarEnd: "20261206T213000",
      },
    ],
  },

  stories: [
    {
      title: "Pertemuan Pertama",
      year: "2022",
      image: "assets/images/story-moment.jpg",
      text: "Pertemuan tak terduga dalam sebuah proyek kolaborasi desain dan teknologi mempertemukan kami. Dari obrolan singkat tentang kopi hingga diskusi panjang tentang mimpi masa depan, benih kenyamanan perlahan tumbuh.",
    },
    {
      title: "Komitmen & Lamaran",
      year: "2026",
      image: "assets/images/couple-outdoor.jpg",
      text: "Setelah melalui berbagai musim kehidupan bersama, kami memantapkan hati untuk melangkah lebih serius. Dengan restu kedua orang tua dan keluarga, kami mengikat janji dalam acara lamaran hangat.",
    },
    {
      title: "Menuju Pelaminan",
      year: "Des 2026",
      image: "assets/images/hero-cover.png",
      text: "Kini tibalah saat yang kami nantikan untuk menyatukan dua keluarga dalam ikatan suci pernikahan. Kami berharap doa dan kehadiran Anda menjadi bagian terindah dalam babak baru hidup kami.",
    },
  ],

  rundown: [
    {
      title: "Persiapan & Kedatangan Tamu",
      time: "08.00 WIB",
      description: "Pengantin, keluarga inti, dan tamu undangan bersiap di lokasi akad.",
      icon: "welcome",
    },
    {
      title: "Akad Nikah",
      time: "09.00 WIB",
      description:
        "Pembukaan oleh MC, pembacaan ayat suci Al-Qur'an, khutbah nikah, prosesi ijab kabul, dan doa bersama.",
      icon: "rings",
    },
    {
      title: "Resepsi Pernikahan",
      time: "11.00 WIB",
      description:
        "Sambutan keluarga kedua mempelai, sesi salam restu, hiburan musik akustik, dan foto bersama.",
      icon: "music",
    },
    {
      title: "Acara Puncak & Ramah Tamah",
      time: "13.00 WIB - Selesai",
      description: "Santap siang bersama dan ramah tamah hangat bersama sahabat serta keluarga.",
      icon: "cheers",
    },
  ],

  gifts: {
    intro:
      "Doa restu Bapak/Ibu sekalian merupakan karunia yang sangat berarti bagi kami. Jika memberi adalah ungkapan tanda kasih, Bapak/Ibu dapat menyampaikan hadiah secara cashless maupun kado fisik.",
    toggleNote:
      "Klik tombol di bawah untuk menampilkan atau menyembunyikan daftar rekening digital.",
    accounts: [
      {
        bankCode: "BCA",
        bankName: "Bank Central Asia",
        accountNumber: "1234567890",
        accountHolder: "Hida",
        accent: "#005baa",
      },
      {
        bankCode: "MANDIRI",
        bankName: "Bank Mandiri",
        accountNumber: "0987654321012",
        accountHolder: "Ebbar",
        accent: "#003d79",
      },
      {
        bankCode: "BSI",
        bankName: "Bank Syariah Indonesia",
        accountNumber: "7123456789",
        accountHolder: "Ebbar & Hida",
        accent: "#00a39d",
      },
    ],
    physicalGift: {
      recipient: "Hida (0812-3456-7890)",
      address: "Jl. Kemang Raya No. 45, Kel. Bangka, Jakarta Selatan 12730",
      wishlist: [
        "Peralatan Kopi & Dapur Minimalis",
        "Set Handuk & Perlengkapan Kamar",
        "Peralatan Makan Keramik",
      ],
    },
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
      src: "assets/images/hero-cover.png",
      caption: "Potret Studio Klasik — Ebbar & Hida",
    },
    {
      src: "assets/images/couple-outdoor.jpg",
      caption: "Senja di Taman — Momen Kebersamaan",
    },
    {
      src: "assets/images/groom-portrait.jpg",
      caption: "Ebbar",
    },
    {
      src: "assets/images/bride-portrait.jpg",
      caption: "Hida",
    },
    {
      src: "assets/images/story-moment.jpg",
      caption: "Langkah Bersama Menuju Masa Depan",
    },
  ],

  closing: {
    thankYouTitle: "Terima Kasih",
    subtitle:
      "Atas doa restu dan kehadirannya, kami yang berbahagia mengucapkan terima kasih.",
    credit: "Undangan Pernikahan Digital • Ebbar & Hida",
  },
};
