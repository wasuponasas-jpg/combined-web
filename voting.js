import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase, ref, onValue, set, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

// --- Firebase Config for Voting ---
const votingFirebaseConfig = {
    apiKey: "AIzaSyBbSLmseNMO4U4fZFf_G6zi8J9XbugI2pE",
    authDomain: "voting-web67.firebaseapp.com",
    databaseURL: "https://voting-web67-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "voting-web6",
    storageBucket: "voting-web67.firebasestorage.app",
    messagingSenderId: "398836916975",
    appId: "1:398836916975:web:f8bdf99247ea635ef3b11a"
};

// Initialize Application
const votingApp = initializeApp(votingFirebaseConfig, "votingAppInstance");
const votingDb = getDatabase(votingApp);

// State
let candidates = [];
let scores = {};
let voteChart = null;

// --- Database Connection Status Dot ---
const votingConnectedRef = ref(votingDb, ".info/connected");
onValue(votingConnectedRef, (snap) => {
    const badge = document.getElementById('badge-voting');
    if (badge) {
        if (snap.val() === true) {
            badge.innerHTML = `<span class="status-dot success"></span> <span>เชื่อมต่อฐานข้อมูล</span>`;
        } else {
            badge.innerHTML = `<span class="status-dot danger"></span> <span>ขาดการติดต่อ</span>`;
        }
    }
});

// Setup listeners for Candidates and Scores
const candidatesRef = ref(votingDb, 'candidates');
onValue(candidatesRef, (snapshot) => {
    const data = snapshot.val();
    candidates = data ? Object.values(data) : [];
    
    renderCandidates();
    
    if (document.getElementById('voting-admin-section').style.display === 'block') {
        renderAdminCandidates();
        updateAdminUI();
    }
});

const scoresRef = ref(votingDb, 'scores');
onValue(scoresRef, (snapshot) => {
    scores = snapshot.val() || {};
    
    if (document.getElementById('voting-admin-section').style.display === 'block') {
        updateAdminUI();
    }
});

// --- Candidates Rendering ---
function renderCandidates() {
    const grid = document.getElementById('candidate-grid');
    if (!grid) return;
    grid.innerHTML = '';
    
    if (candidates.length === 0) {
        grid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 40px 0;">ยังไม่มีรายชื่อผู้สมัครในระบบขณะนี้</p>';
        return;
    }
    
    candidates.forEach(candidate => {
        const imgUrl = candidate.image && candidate.image.startsWith('Pictures/') ? candidate.image : 'Pictures/' + (candidate.image || 'ตังทองมี coca.png');
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <div class="img-container">
                <img src="${imgUrl}" alt="${candidate.name}" onerror="this.src='Pictures/ตังทองมี coca.png'">
            </div>
            <div class="card-info">
                <h3>${candidate.name}</h3>
                <button onclick="vote('${candidate.id}')" class="btn btn-primary btn-full">
                    <i class="fa-solid fa-check-to-slot"></i> ลงคะแนน
                </button>
            </div>
        `;
        grid.appendChild(card);
    });
}

// Vote action
window.vote = function(id) {
    const voteRef = ref(votingDb, `scores/${id}`);
    runTransaction(voteRef, (currentValue) => {
        return (currentValue || 0) + 1;
    }).then(() => {
        const candidate = candidates.find(c => c.id === id);
        const statusEl = document.getElementById('vote-status');
        statusEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> ขอบคุณที่ลงคะแนนเสียงให้ <strong>${candidate ? candidate.name : 'ผู้สมัคร'}</strong> เรียบร้อย!`;
        setTimeout(() => { statusEl.innerHTML = ''; }, 3000);
    }).catch((err) => {
        console.error("Vote failed: ", err);
        alert("ลงคะแนนโหวตไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    });
};

// --- Voting Admin Navigation & Controls ---
window.showVotingAdminLogin = function() {
    document.getElementById('vote-home-section').style.display = 'none';
    document.getElementById('voting-login-section').style.display = 'block';
    document.getElementById('voting-admin-section').style.display = 'none';
};

window.exitVotingAdminLogin = function() {
    document.getElementById('vote-home-section').style.display = 'block';
    document.getElementById('voting-login-section').style.display = 'none';
    document.getElementById('voting-admin-section').style.display = 'none';
};

window.handleVotingAdminLogin = function(event) {
    event.preventDefault();
    const passInput = document.getElementById('voting-admin-password');
    const errorEl = document.getElementById('voting-login-error');
    
    if (passInput.value === '07042558') {
        errorEl.style.display = 'none';
        passInput.value = '';
        
        document.getElementById('vote-home-section').style.display = 'none';
        document.getElementById('voting-login-section').style.display = 'none';
        document.getElementById('voting-admin-section').style.display = 'block';
        
        initChart();
        renderAdminCandidates();
        updateAdminUI();
    } else {
        errorEl.style.display = 'flex';
    }
};

window.logoutVotingAdmin = function() {
    exitVotingAdminLogin();
};

function initChart() {
    const canvas = document.getElementById('voteChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    if (voteChart) voteChart.destroy();

    voteChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: candidates.map(c => c.name),
            datasets: [{
                label: 'คะแนนโหวต',
                data: candidates.map(c => scores[c.id] || 0),
                backgroundColor: 'rgba(108, 92, 231, 0.7)',
                borderColor: 'rgba(108, 92, 231, 1)',
                borderWidth: 1.5,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: { 
                y: { 
                    beginAtZero: true, 
                    ticks: { stepSize: 1, color: '#a5b1c2' },
                    grid: { color: 'rgba(255, 255, 255, 0.05)' }
                },
                x: {
                    ticks: { color: '#a5b1c2' },
                    grid: { display: false }
                }
            },
            plugins: { legend: { display: false } }
        }
    });
}

window.updateAdminUI = function() {
    if (voteChart) {
        voteChart.data.labels = candidates.map(c => c.name);
        voteChart.data.datasets[0].data = candidates.map(c => scores[c.id] || 0);
        voteChart.update();
    }

    const summary = document.getElementById('score-summary');
    if (!summary) return;
    summary.innerHTML = '';
    
    candidates.forEach(c => {
        const item = document.createElement('div');
        item.className = 'score-item';
        item.innerHTML = `
            <span class="score-name">${c.name}</span>
            <span class="score-value">${scores[c.id] || 0} โหวต</span>
        `;
        summary.appendChild(item);
    });
};

window.addCandidate = function() {
    const nameInput = document.getElementById('new-candidate-name');
    const imageSelect = document.getElementById('new-candidate-image');
    
    if (!nameInput.value.trim()) return alert('กรุณากรอกชื่อผู้สมัคร');
    if (!imageSelect.value) return alert('กรุณาเลือกรูปภาพ');
    
    let fullName = nameInput.value.trim();
    if (!fullName.startsWith('ผู้สมัคร')) {
        fullName = 'ผู้สมัคร ' + fullName;
    }

    const id = 'c' + Date.now();
    const newCandidate = {
        id: id,
        name: fullName,
        image: imageSelect.value
    };

    set(ref(votingDb, `candidates/${id}`), newCandidate)
        .then(() => {
            nameInput.value = '';
            imageSelect.value = '';
            alert('เพิ่มผู้สมัครสำเร็จ!');
        })
        .catch(err => alert('ไม่สามารถเพิ่มผู้สมัครได้: ' + err.message));
};

window.deleteCandidate = function(id) {
    if (!confirm('ยืนยันการลบผู้สมัครรายนี้? (คะแนนจะยังคงอยู่ในระบบแต่จะไม่แสดงผล)')) return;
    
    set(ref(votingDb, `candidates/${id}`), null)
        .then(() => {
            alert('ลบรายชื่อผู้สมัครออกสำเร็จ');
        })
        .catch(err => alert('ไม่สามารถลบผู้สมัครได้: ' + err.message));
};

function renderAdminCandidates() {
    const list = document.getElementById('admin-candidate-list');
    if (!list) return;
    list.innerHTML = '';
    
    candidates.forEach(c => {
        const imgUrl = c.image && c.image.startsWith('Pictures/') ? c.image : 'Pictures/' + (c.image || 'ตังทองมี coca.png');
        const item = document.createElement('div');
        item.className = 'score-item';
        item.style.marginBottom = '10px';
        item.innerHTML = `
            <div style="display:flex; align-items:center; gap:15px;">
                <img src="${imgUrl}" style="width:45px; height:45px; object-fit:cover; border-radius:50%; border: 1.5px solid var(--primary);" onerror="this.src='Pictures/ตังทองมี coca.png'">
                <div style="display:flex; flex-direction:column;">
                    <strong style="color:white; font-size:0.95rem;">${c.name}</strong>
                    <small style="color:var(--text-muted); font-size:0.75rem;">ไฟล์: ${c.image}</small>
                </div>
            </div>
            <button onclick="deleteCandidate('${c.id}')" class="btn btn-danger" style="padding:8px 15px; font-size:0.8rem;">
                <i class="fa-solid fa-trash"></i> ลบผู้สมัคร
            </button>
        `;
        list.appendChild(item);
    });
}

window.refreshScores = () => updateAdminUI();

window.resetScores = function() {
    if (!confirm('คุณต้องการล้างคะแนนทั้งหมดใช่หรือไม่?')) return;
    const resetData = {};
    candidates.forEach(c => resetData[c.id] = 0);
    set(ref(votingDb, 'scores'), resetData)
        .then(() => alert('คะแนนถูกรีเซ็ตเรียบร้อยแล้ว'))
        .catch(err => alert(err.message));
};
