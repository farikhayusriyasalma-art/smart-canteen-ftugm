const databaseMenuNormal = {
    "SGLC": ["Nasi Ayam Geprek", "Mie Ayam Pangsit", "Soto Ayam Kampung", "Bakso Sapi Urat", "Es Teh Manis", "Kopi Susu", "Gorengan"],
    "DTSL (Teknik Sipil & Lingkungan)": ["Soto Daging", "Nasi Rames", "Ayam Bakar", "Gado-Gado", "Es Kelapa", "Kopi Hitam"],
    "DTMI (Teknik Mesin & Industri)": ["Ayam Geprek Ijo", "Nasi Gila", "Mie Bakso", "Sate Ayam", "Es Milo", "Tahu Bakar"],
    "DTETI (Teknik Elektro & Teknologi Informasi)": ["Ayam Crispy", "Burger Keju", "Mie Kuah", "Kebab", "Es Matcha", "Roti Bakar"],
    "DTGD (Teknik Geodesi)": ["Rendang", "Bakso Solo", "Mie Seafood", "Pempek", "Jus Alpukat"],
    "DTGL (Teknik Geologi)": ["Soto Lamongan", "Ayam Kalasan", "Sup Iga", "Jus Mangga", "Tahu Gejrot"],
    "DTK (Teknik Kimia)": ["Ayam Kremes", "Mie Kuah", "Soto Kudus", "Es Lemon Tea", "Cireng"],
    "DTNTF (Teknik Nuklir & Teknik Fisika)": ["Pecel Lele", "Mie Jawa", "Tahu Kupat", "Es Melon", "Jus Jeruk"],
    "DTAP (Arsitektur & Perencanaan)": ["Pecel Madiun", "Ayam Penyet", "Spaghetti", "Sandwich", "Es Cappuccino", "Teh Tarik"]
};

const listNamaKantin = Object.keys(databaseMenuNormal);
let GlobalDatabase = {};
let currentActiveNode = "SGLC";
let antreanDelivery = [];

let selMenu = "", selPrice = 0, selIdx = null;
let metodeAmbil = "ambil"; 
let metodeBayar = "Cash / Tunai";

// Inisialisasi Database dengan Stok Banyak (Sekitar 70-90)
listNamaKantin.forEach(name => {
    GlobalDatabase[name] = {
        sensor: { suhu: 25.5, kelembapan: 50, cahaya: 350, suara: 55 },
        kursi: Array.from({ length: 40 }, () => Math.random() > 0.6 ? "ready" : "occupied"),
        menu: databaseMenuNormal[name].map((m, idx) => {
            const stokAcak = idx === databaseMenuNormal[name].length - 1 ? 0 : Math.floor(Math.random() * 20) + 70;
            return {
                nama: m,
                stok: stokAcak,
                harga: m.includes("Es") || m.includes("Teh") || m.includes("Kopi") || m.includes("Jus") ? 5000 : 15000
            }
        }),
        totalOrders: Math.floor(Math.random() * 20) + 15
    };
});

window.onload = function() {
    buildSidebar();
    buildBarChart();
    refreshLayout();
    initClock();
    initPengaduan();
    
    setInterval(updateTelemetry, 3000);
    setInterval(updateDeliveryLogic, 4000);
    setInterval(updateTicker, 5000);
};

function initClock() {
    setInterval(() => {
        document.getElementById("live-clock").textContent = new Date().toLocaleTimeString('id-ID');
    }, 1000);
}

function buildSidebar() {
    const list = document.getElementById("kantin-list");
    list.innerHTML = "";
    listNamaKantin.forEach(name => {
        const li = document.createElement("li");
        li.textContent = name;
        li.title = name;
        if(name === currentActiveNode) li.classList.add("active");
        li.onclick = () => {
            currentActiveNode = name;
            document.querySelectorAll("#kantin-list li").forEach(el => el.classList.remove("active"));
            li.classList.add("active");
            document.getElementById("active-kantin-title").textContent = name;
            refreshLayout();
        };
        list.appendChild(li);
    });
}

function refreshLayout() {
    const db = GlobalDatabase[currentActiveNode];
    
    document.getElementById("txt-suhu").textContent = db.sensor.suhu.toFixed(1);
    document.getElementById("txt-kelembapan").textContent = db.sensor.kelembapan;
    document.getElementById("txt-cahaya").textContent = db.sensor.cahaya;
    document.getElementById("txt-suara").textContent = db.sensor.suara;
    
    // Set Status Text Realistis
    document.getElementById("status-suhu").textContent = db.sensor.suhu > 27 ? "AGAK PANAS" : "NORMAL (AC AKTIF)";
    document.getElementById("status-suhu").style.color = db.sensor.suhu > 27 ? "var(--orange)" : "var(--green)";
    document.getElementById("status-kelembapan").textContent = "IDEAL (AMAN)";
    document.getElementById("status-cahaya").textContent = "TERANG CUKUP";
    document.getElementById("status-suara").textContent = db.sensor.suara > 65 ? "BISING (RAMAI)" : "KONDUSIF";
    document.getElementById("status-suara").style.color = db.sensor.suara > 65 ? "var(--yellow)" : "var(--green)";
    
    updateSensorBars(db.sensor);

    const grid = document.getElementById("layout-kursi");
    grid.innerHTML = "";
    let occupied = 0;
    db.kursi.forEach((s, i) => {
        const d = document.createElement("div");
        d.className = `kursi-node ${s}`;
        d.textContent = i + 1;
        if(s === "occupied") occupied++;
        grid.appendChild(d);
    });
    
    const crowdPercent = Math.round((occupied / 40) * 100);
    document.getElementById("txt-kursi-count").textContent = `${occupied}/40 TERISI (${crowdPercent}%)`;
    
    const badge = document.getElementById("badge-crowd");
    if(crowdPercent < 45) { badge.textContent = "🟢 SEPI"; badge.className = "status-pill"; }
    else if(crowdPercent < 80) { badge.textContent = "🟡 RAMAI"; badge.className = "status-pill"; }
    else { badge.textContent = "🔴 PENUH"; badge.className = "status-pill"; }

    filterMenu("");
    updateCharts();
}

function filterMenu(kw) {
    const db = GlobalDatabase[currentActiveNode];
    const container = document.getElementById("daftar-menu");
    container.innerHTML = "";
    db.menu.forEach((item, i) => {
        if(kw && !item.nama.toLowerCase().includes(kw.toLowerCase())) return;
        
        const isHabis = item.stok === 0;
        const div = document.createElement("div");
        div.className = `menu-row ${isHabis ? 'disabled' : ''}`;
        
        const badgeStok = isHabis 
            ? `<span class="stok-badge stok-habis">HABIS</span>` 
            : `<span class="stok-badge">Stok: ${item.stok}</span>`;

        div.innerHTML = `
            <div class="m-title">
                <h5>${item.nama} ${badgeStok}</h5>
                <span style="color:var(--blue-mid); font-size: 0.8rem; font-weight:700;">Rp ${item.harga.toLocaleString()}</span>
            </div>
            <button class="btn-order ${isHabis ? 'btn-disabled' : ''}" 
                    ${isHabis ? 'disabled' : ''} 
                    onclick="openOrderModal('${item.nama}', ${item.harga}, ${i})">
                ${isHabis ? 'PESAN' : 'PESAN'}
            </button>
        `;
        container.appendChild(div);
    });
}

function openOrderModal(name, price, idx) {
    selMenu = name; selPrice = price; selIdx = idx;
    document.getElementById("modal-item-name").textContent = name;
    document.getElementById("modal-item-price").textContent = `Rp ${price.toLocaleString()}`;
    setMetodePengambilan('ambil');
    document.getElementById("modal-overlay").classList.remove("hidden");
}

function setMetodePengambilan(t) {
    metodeAmbil = t;
    document.getElementById("opt-ambil").classList.toggle("active", t === 'ambil');
    document.getElementById("opt-antar").classList.toggle("active", t === 'antar');
    document.getElementById("delivery-warning-box").classList.toggle("hidden", t === 'ambil');
    document.getElementById("meja-input-container").classList.toggle("hidden", t === 'ambil');
}

function setMetodePembayaran(m) {
    metodeBayar = m;
    document.getElementById("opt-cash").classList.toggle("active", m === 'Cash / Tunai');
    document.getElementById("opt-qris").classList.toggle("active", m === 'Digital QRIS');
}

function konfirmasiPesan() {
    let meja = "-";
    if (metodeAmbil === 'antar') {
        meja = document.getElementById("input-nomor-meja").value.trim();
        if(!meja) { alert("Isi nomor meja dulu ya!"); return; }
    }

    const db = GlobalDatabase[currentActiveNode];
    if(db.menu[selIdx].stok > 0) {
        db.menu[selIdx].stok--;
    }

    db.totalOrders++;
    const oid = Math.floor(Math.random() * 900) + 100;
    
    antreanDelivery.unshift({ id: oid, menu: selMenu, step: "dapur" });
    if(antreanDelivery.length > 3) antreanDelivery.pop();

    tutupModal();
    refreshLayout();
    
    const msg = `🆔 ID: #${oid}\n🍴 Menu: ${selMenu}\n📍 Opsi: ${metodeAmbil === 'antar' ? 'Antar Kurir Kaki (Meja '+meja+')' : 'Ambil Mandiri'}\n💳 Bayar: ${metodeBayar}\n------------------\nDiproses oleh kurir jalan kaki internal SGLC Hub!`;
    document.getElementById("wa-message-text").innerText = msg;
    document.getElementById("modal-wa-overlay").classList.remove("hidden");
}

function filterKantin(kw) {
    const list = document.getElementById("kantin-list");
    list.innerHTML = "";
    listNamaKantin.forEach(name => {
        if(kw && !name.toLowerCase().includes(kw.toLowerCase())) return;
        const li = document.createElement("li");
        li.textContent = name;
        li.title = name;
        if(name === currentActiveNode) li.classList.add("active");
        li.onclick = () => {
            currentActiveNode = name;
            document.querySelectorAll("#kantin-list li").forEach(el => el.classList.remove("active"));
            li.classList.add("active");
            document.getElementById("active-kantin-title").textContent = name;
            refreshLayout();
        };
        list.appendChild(li);
    });
}

function tutupModal() { document.getElementById("modal-overlay").classList.add("hidden"); }
function tutupModalWA() { document.getElementById("modal-wa-overlay").classList.add("hidden"); }

function updateSensorBars(s) {
    document.getElementById("bar-suhu").style.width = (s.suhu/40)*100 + "%";
    document.getElementById("bar-kelembapan").style.width = s.kelembapan + "%";
    document.getElementById("bar-cahaya").style.width = (s.cahaya/600)*100 + "%";
    document.getElementById("bar-suara").style.width = s.suara + "%";
}

function initPengaduan() {
    const grid = document.getElementById("expiry-grid");
    const keluhan = [
        { n: "Meja Koridor Lantai 2", e: "Kotor belum dilap", s: "RESPON SEGERA", c: "danger" },
        { n: "Stand Utama — Antrean", e: "Pelayanan agak lama", s: "Monitoring Dapur", c: "warning" },
        { n: "Fasilitas Kursi No 14", e: "Goyang/Kurang stabil", s: "Ditandai Teknis", c: "warning" },
        { n: "Aplikasi E-Kantin", e: "QRIS sempat lemot", s: "Sistem Stabil", c: "safe" },
        { n: "Area Wastafel SGLC", e: "Sabun cuci tangan habis", s: "ISI ULANG", c: "danger" },
        { n: "Kebisingan Stand 04", e: "Suara blender terlalu keras", s: "Evaluasi Alat", c: "safe" }
    ];
    grid.innerHTML = "";
    keluhan.forEach(i => {
        const card = document.createElement("div");
        card.className = `expiry-card status-${i.c}`;
        card.innerHTML = `<h5>📍 ${i.n}</h5><p>Masalah: "${i.e}"</p><span>Status: ${i.s}</span>`;
        grid.appendChild(card);
    });
}

function updateTelemetry() {
    listNamaKantin.forEach(n => {
        const db = GlobalDatabase[n];
        db.sensor.suhu += (Math.random() - 0.5);
        if(db.sensor.suhu < 22) db.sensor.suhu = 22;
        if(db.sensor.suhu > 31) db.sensor.suhu = 31;
        
        let r = Math.floor(Math.random() * 40);
        db.kursi[r] = db.kursi[r] === "ready" ? "occupied" : "ready";
    });
    refreshLayout();
}

function buildBarChart() {
    const w = document.getElementById("bar-chart-wrapper");
    w.innerHTML = "";
    listNamaKantin.forEach((n, i) => {
        const labelPendek = n.includes("(") ? n.split(" ")[0] : n;
        const div = document.createElement("div");
        div.className = "bar-wrapper";
        div.innerHTML = `<span class="bar-val" id="bv-${i}">0</span><div class="bar-pipe" id="bp-${i}" style="height:0"></div><span class="bar-label">${labelPendek}</span>`;
        w.appendChild(div);
    });
}

function updateCharts() {
    listNamaKantin.forEach((n, i) => {
        const db = GlobalDatabase[n];
        const p = document.getElementById(`bp-${i}`);
        const v = document.getElementById(`bv-${i}`);
        if(p) { p.style.height = (db.totalOrders * 2.5) + "px"; v.innerText = db.totalOrders; }
    });
}

function updateTicker() {
    const c = document.getElementById("ticker-container");
    const t = new Date().toLocaleTimeString();
    const span = document.createElement("span");
    span.innerText = `[${t}] TICKER LOG: Mengawasi ${currentActiveNode}. Menunggu laporan masuk dari civitas akademika...`;
    c.prepend(span);
    if(c.children.length > 5) c.lastChild.remove();
}

function updateDeliveryLogic() {
    const c = document.getElementById("live-delivery-tracker");
    if(antreanDelivery.length === 0) return;
    c.innerHTML = "";
    antreanDelivery.forEach(o => {
        const div = document.createElement("div");
        div.className = "dlv-card";
        div.innerHTML = `<div><strong>#${o.id}</strong><br>${o.menu}</div><span class="dlv-step-badge">PROSES</span>`;
        c.appendChild(div);
    });
}

function simulasiNotifWA() {
    const waktuSekarang = new Date().toLocaleTimeString('id-ID', {hour: '2-digit', minute:'2-digit'});
    const teksAudit = `========================================
🚨 BROADCAST TIKET PENGADUAN KONSUMEN
========================================
DITERIMA PADA : ${waktuSekarang} WIB
KLASIFIKASI   : KRITIS & BUTUH TINDAKAN
----------------------------------------
DAFTAR MASALAH AKTIF DI LAPANGAN:
1. Meja Koridor -> "Kotor belum dilap" (DANGER)
2. Area Wastafel -> "Sabun cuci tangan habis" (DANGER)
3. Kursi No 14  -> "Goyang/Kurang stabil" (WARNING)

Pesan instruksi otomatis telah diteruskan ke tim kebersihan area ${currentActiveNode} FT UGM!
========================================
E-Kantin Complain Center Device`;

    document.getElementById("wa-message-text").innerText = teksAudit;
    document.getElementById("modal-wa-overlay").classList.remove("hidden");
}