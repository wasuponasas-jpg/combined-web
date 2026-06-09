import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase, ref, onValue, push, onChildChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, setPersistence, browserLocalPersistence, browserSessionPersistence } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// --- Firebase Config for PC Control ---
const pcFirebaseConfig = {
    apiKey: "AIzaSyB1CcrJmQetE9rz85ETDljpCmmp87ZpRUw",
    authDomain: "project-that-control-pc.firebaseapp.com",
    databaseURL: "https://project-that-control-pc-default-rtdb.asia-southeast1.firebasedatabase.app/",
    projectId: "project-that-control-pc",
    storageBucket: "project-that-control-pc.firebasestorage.app",
    messagingSenderId: "340579506273",
    appId: "1:340579506273:web:cee02e89a3c8f9cde77220",
    measurementId: "G-1XP19RBE9J"
};

// Initialize Application
const pcApp = initializeApp(pcFirebaseConfig, "pcAppInstance");
const pcDb = getDatabase(pcApp);
const pcAuth = getAuth(pcApp);

// --- Database Connection & Auth Status Dot ---
const pcConnectedRef = ref(pcDb, ".info/connected");
onValue(pcConnectedRef, (snap) => {
    const badge = document.getElementById('badge-pc');
    if (badge) {
        if (pcAuth.currentUser) {
            if (snap.val() === true) {
                badge.innerHTML = `<span class="status-dot success"></span> <span>ควบคุม PC: เชื่อมต่อ</span>`;
            } else {
                badge.innerHTML = `<span class="status-dot danger"></span> <span>ขาดการติดต่อ</span>`;
            }
        } else {
            if (snap.val() === true) {
                badge.innerHTML = `<span class="status-dot warning"></span> <span>พร้อมล็อกอิน</span>`;
            } else {
                badge.innerHTML = `<span class="status-dot danger"></span> <span>ขาดการติดต่อ</span>`;
            }
        }
    }
});

// --- Auth State Changes Observer ---
onAuthStateChanged(pcAuth, (user) => {
    const authSection = document.getElementById('pc-auth-section');
    const controlSection = document.getElementById('pc-control-section');
    const badge = document.getElementById('badge-pc');
    
    if (user) {
        if (authSection) authSection.style.display = 'none';
        if (controlSection) controlSection.style.display = 'block';
        
        const statusEl = document.getElementById('pc-session-status');
        if (statusEl) {
            statusEl.innerHTML = `สิทธิ์การควบคุม: ได้รับอนุมัติ (<span style="color: var(--secondary); font-weight:600;">${user.email}</span>)`;
        }
        if (badge) badge.innerHTML = `<span class="status-dot success"></span> <span>ควบคุม PC: ออนไลน์</span>`;
    } else {
        if (authSection) authSection.style.display = 'block';
        if (controlSection) controlSection.style.display = 'none';
        if (badge) badge.innerHTML = `<span class="status-dot warning"></span> <span>พร้อมล็อกอิน</span>`;
    }
});

// Login Handlers
window.handlePcLogin = async (event) => {
    event.preventDefault();
    const email = document.getElementById('pc-login-email').value;
    const pass = document.getElementById('pc-login-password').value;
    const rememberMe = document.getElementById('pc-remember-me').checked;
    const authError = document.getElementById('pc-auth-error');
    
    if (authError) authError.style.display = 'none';

    try {
        const persistence = rememberMe ? browserLocalPersistence : browserSessionPersistence;
        await setPersistence(pcAuth, persistence);
        await signInWithEmailAndPassword(pcAuth, email, pass);
    } catch (error) {
        console.error("Auth error: ", error);
        if (authError) {
            authError.innerText = "ลงชื่อเข้าใช้ไม่สำเร็จ: " + error.message;
            authError.style.display = 'flex';
        }
    }
};

window.handlePcLogout = () => {
    signOut(pcAuth).then(() => {
        alert("ออกจากระบบควบคุมสำเร็จ");
    });
};

// --- Command Dispatch Engine ---
window.sendPcCommand = (type, payload = '') => {
    if (!pcAuth.currentUser) return alert("เซสชันล็อกเอาต์แล้ว กรุณาลงชื่อเข้าใช้ใหม่");

    const commandsRef = ref(pcDb, 'commands');
    const newCmdRef = push(commandsRef, {
        type,
        payload,
        executed: false,
        sender: pcAuth.currentUser.uid,
        timestamp: Date.now()
    });

    const outputEl = document.getElementById('pc-output');
    if (outputEl) {
        outputEl.innerText = `[${new Date().toLocaleTimeString()}] Sent command: ${type} ${payload}\nWaiting for response from PC agent...`;
    }
    
    if (type === 'screenshot') {
        const placeholder = document.getElementById('screenshot-placeholder');
        const img = document.getElementById('pc-screenshot-preview');
        if (img) img.style.display = 'none';
        if (placeholder) {
            placeholder.style.display = 'flex';
            placeholder.innerHTML = `<i class="fa-solid fa-spinner fa-spin" style="font-size:3rem;"></i><p style="margin-top:10px;">กำลังประมวลผลถ่ายสกรีนช็อต...</p>`;
        }
    }

    onChildChanged(commandsRef, (snapshot) => {
        if (snapshot.key === newCmdRef.key) {
            const data = snapshot.val();
            if (data.executed) {
                if (data.type === 'screenshot' && data.result) {
                    const img = document.getElementById('pc-screenshot-preview');
                    const placeholder = document.getElementById('screenshot-placeholder');
                    if (img) {
                        img.src = data.result;
                        img.style.display = 'block';
                    }
                    if (placeholder) placeholder.style.display = 'none';
                    if (outputEl) outputEl.innerText = `[${new Date().toLocaleTimeString()}] PC Screenshot loaded!`;
                } else if (data.result) {
                    if (outputEl) outputEl.innerText = `[${new Date().toLocaleTimeString()}] PC Output:\n${data.result}`;
                } else if (data.error) {
                    if (outputEl) outputEl.innerText = `[${new Date().toLocaleTimeString()}] PC Error:\n${data.error}`;
                } else {
                    if (outputEl) outputEl.innerText = `[${new Date().toLocaleTimeString()}] Command executed successfully (no stdout returned)`;
                }
            }
        }
    });
};

window.sendPcShell = () => {
    const input = document.getElementById('pc-shell-input');
    if (input && input.value.trim()) {
        window.sendPcCommand('shell', input.value.trim());
        input.value = '';
    }
};
