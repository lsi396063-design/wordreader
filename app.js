// =====================
//   全局常量与状态
// =====================

// 本地存储键名集合
const STORAGE_KEYS = {
    BOOKS: 'word_books_data',
    CURRENT_BOOK_ID: 'current_book_id',
    LEARNED_PREFIX: 'learned_words_',
    APP_STATE_PREFIX: 'app_state_',
    SETTINGS: 'speech_settings' // 保存语速 + 当前语音风格 + 系统声音
};

// 词书与学习状态
let wordBooks = [];          // 所有词书
let currentBookId = null;    // 当前词书 ID
let currentBook = null;      // 当前词书对象
let wordList = [];           // 当前词书的单词列表

let currentIndex = 0;        // 当前单词索引（0-based）
let learnedWords = new Set();// 已学习单词索引集合
let learnedCount = 0;        // 已学习数量

// 自动播放与语音
let speech = null;           // window.speechSynthesis
let autoPlayMode = false;

// 语速调节：作为“在语音风格基础上的倍数”，默认 1.0 = 不改变
let speechRate = 1.0;

// 导入临时词表，等待命名
let tempImportedWords = [];

// 系统 voice 列表与当前选择的系统声音名
let availableVoices = [];            // 浏览器返回的所有 voice
let selectedSystemVoiceName = null;  // 当前选择的具体系统声音名称

// =====================
//  语音风格预设 profiles
// =====================

const voiceProfiles = {
    // --- 考试感：男声 ---
    exam_male_standard: {
        key: 'exam_male_standard',
        label: '考试男声（标准）',
        description: '接近四级听力真题的标准男声，美音，语速略快。',
        lang: 'en-US',
        gender: 'male',
        style: 'exam',
        rate: 1.1,
        pitch: 1.0,
        volume: 1.0
    },
    exam_male_fast: {
        key: 'exam_male_fast',
        label: '考试男声（冲刺快速）',
        description: '比真题稍快，用于考前冲刺、加大训练强度。',
        lang: 'en-US',
        gender: 'male',
        style: 'exam',
        rate: 1.25,
        pitch: 1.0,
        volume: 1.0
    },
    exam_male_slow: {
        key: 'exam_male_slow',
        label: '考试男声（训练减速）',
        description: '音色接近考试，但语速明显降低，适合基础阶段精听。',
        lang: 'en-US',
        gender: 'male',
        style: 'exam',
        rate: 0.9,
        pitch: 1.0,
        volume: 1.0
    },

    // --- 考试感：女声 ---
    exam_female_standard: {
        key: 'exam_female_standard',
        label: '考试女声（标准）',
        description: '清晰明亮的女声，美音，句子边界清楚，偏考试风格。',
        lang: 'en-US',
        gender: 'female',
        style: 'exam',
        rate: 1.05,
        pitch: 1.1,
        volume: 1.0
    },
    exam_female_slow: {
        key: 'exam_female_slow',
        label: '考试女声（慢速训练）',
        description: '适合刚上手的精听、逐句跟读。',
        lang: 'en-US',
        gender: 'female',
        style: 'exam',
        rate: 0.9,
        pitch: 1.1,
        volume: 1.0
    },

    // --- 口语感：男声 ---
    spoken_male_casual: {
        key: 'spoken_male_casual',
        label: '口语男声（日常聊天）',
        description: '像美剧里年轻男生聊天，语速稍快、语调自然。',
        lang: 'en-US',
        gender: 'male',
        style: 'spoken',
        rate: 1.15,
        pitch: 1.05,
        volume: 1.0
    },
    spoken_male_bbc: {
        key: 'spoken_male_bbc',
        label: '口语男声（英音 BBC 风）',
        description: '偏英音、新闻/纪录片风格，节奏稳重。',
        lang: 'en-GB',
        gender: 'male',
        style: 'spoken',
        rate: 1.0,
        pitch: 0.95,
        volume: 1.0
    },

    // --- 口语感：女声 ---
    spoken_female_teacher: {
        key: 'spoken_female_teacher',
        label: '口语女声（老师讲解）',
        description: '像网课老师的讲解声，语速适中偏慢，语调亲切。',
        lang: 'en-US',
        gender: 'female',
        style: 'spoken',
        rate: 0.95,
        pitch: 1.15,
        volume: 1.0
    },
    spoken_female_friendly: {
        key: 'spoken_female_friendly',
        label: '口语女声（轻松对话）',
        description: '日常对话感，适合口语材料、对话听力。',
        lang: 'en-US',
        gender: 'female',
        style: 'spoken',
        rate: 1.1,
        pitch: 1.1,
        volume: 1.0
    },

    // --- 通用超慢精听 ---
    training_super_slow: {
        key: 'training_super_slow',
        label: '训练专用（超慢精听）',
        description: '极慢语速，适合零基础或逐词跟读。',
        lang: 'en-US',
        gender: 'neutral',
        style: 'training',
        rate: 0.7,
        pitch: 1.0,
        volume: 1.0
    }
};

// 当前使用的语音 profile key
let currentVoiceProfileKey = 'exam_male_standard';

// 获取当前预设
function getCurrentVoiceProfile() {
    return voiceProfiles[currentVoiceProfileKey] || voiceProfiles.exam_male_standard;
}

// 切换语音风格
function setVoiceProfile(key) {
    if (!voiceProfiles[key]) return;
    currentVoiceProfileKey = key;
    saveData();
}

// =====================
//   初始化入口
// =====================

document.addEventListener('DOMContentLoaded', () => {
    initSpeech();
    applyTheme(currentThemeKey);
    loadThemeSelectOptions();
    loadData();
    renderBooksList();
    updateWordDisplay();
    bindEvents();
});

// =====================
//   语音初始化
// =====================

function initSpeech() {
    if (!('speechSynthesis' in window)) {
        alert('浏览器不支持朗读功能。');
        return;
    }

    speech = window.speechSynthesis;

    function loadVoices() {
        availableVoices = speech.getVoices() || [];
        populateVoiceSelectors();
    }

    speech.addEventListener('voiceschanged', loadVoices);
    loadVoices();
}

// 填充语音选择下拉框
function populateVoiceSelectors() {
    const profileSelect = document.getElementById('voiceProfileSelect');
    const systemSelect = document.getElementById('systemVoiceSelect');
    if (!profileSelect || !systemSelect) return;

    // 语音风格下拉
    profileSelect.innerHTML = '';
    for (const key in voiceProfiles) {
        const p = voiceProfiles[key];
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = `${p.label} (${p.lang})`;
        if (key === currentVoiceProfileKey) opt.selected = true;
        profileSelect.appendChild(opt);
    }

    profileSelect.onchange = () => {
        setVoiceProfile(profileSelect.value);
        showVoiceSwitchToast(`已切换语音风格：${voiceProfiles[profileSelect.value].label}`);
    };

    // 系统声音下拉
    systemSelect.innerHTML = '';

    if (!availableVoices.length) {
        const opt = document.createElement('option');
        opt.textContent = '（未检测到系统声音）';
        systemSelect.appendChild(opt);
        systemSelect.disabled = true;
        return;
    }

    systemSelect.disabled = false;

    let firstEnglish = null;

    availableVoices.forEach(v => {
        const opt = document.createElement('option');
        opt.value = v.name;
        opt.textContent = `${v.name} (${v.lang})`;
        if (!firstEnglish && /^en/i.test(v.lang)) firstEnglish = v.name;
        systemSelect.appendChild(opt);
    });

    if (selectedSystemVoiceName) {
        systemSelect.value = selectedSystemVoiceName;
    } else if (firstEnglish) {
        systemSelect.value = firstEnglish;
        selectedSystemVoiceName = firstEnglish;
    }

    systemSelect.onchange = () => {
        selectedSystemVoiceName = systemSelect.value;
        saveData();
        showVoiceSwitchToast(`已切换系统声音：${selectedSystemVoiceName}`);
    };
}

// Toast 提示
function showVoiceSwitchToast(msg) {
    let t = document.getElementById('voiceToast');
    if (!t) {
        t = document.createElement('div');
        t.id = 'voiceToast';
        t.style.position = 'fixed';
        t.style.bottom = '30px';
        t.style.left = '50%';
        t.style.transform = 'translateX(-50%)';
        t.style.background = 'rgba(0,0,0,0.75)';
        t.style.color = '#fff';
        t.style.padding = '8px 14px';
        t.style.borderRadius = '8px';
        t.style.fontSize = '14px';
        t.style.zIndex = '9999';
        t.style.transition = 'opacity .3s';
        document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = '1';
    setTimeout(() => t.style.opacity = '0', 2000);
}
// =====================
//   数据加载 & 保存
// =====================

function loadData() {
    try {
        // 词书数据
        const booksData = localStorage.getItem(STORAGE_KEYS.BOOKS);
        if (booksData) wordBooks = JSON.parse(booksData);

        // 当前词书 ID
        const savedId = localStorage.getItem(STORAGE_KEYS.CURRENT_BOOK_ID);
        if (savedId) currentBookId = savedId;

        // 语音设置
        const settingsData = localStorage.getItem(STORAGE_KEYS.SETTINGS);
        if (settingsData) {
            const s = JSON.parse(settingsData);
            if (typeof s.rate === 'number') speechRate = s.rate;
            if (s.profileKey && voiceProfiles[s.profileKey]) currentVoiceProfileKey = s.profileKey;
            if (s.systemVoiceName) selectedSystemVoiceName = s.systemVoiceName;
        }

        // 若有词书，加载当前词书
        if (wordBooks.length > 0) {
            if (!currentBookId || !wordBooks.find(b => b.id === currentBookId))
                currentBookId = wordBooks[0].id;

            currentBook = wordBooks.find(b => b.id === currentBookId);
            wordList = currentBook.words || [];

            const learnedData = localStorage.getItem(STORAGE_KEYS.LEARNED_PREFIX + currentBookId);
            if (learnedData) {
                const arr = JSON.parse(learnedData);
                learnedWords = new Set(arr);
                learnedCount = learnedWords.size;
            }

            const stateData = localStorage.getItem(STORAGE_KEYS.APP_STATE_PREFIX + currentBookId);
            if (stateData) {
                const st = JSON.parse(stateData);
                if (typeof st.currentIndex === 'number' && st.currentIndex < wordList.length)
                    currentIndex = st.currentIndex;
            }
        }

        updateSpeedButtonText();
    } catch (e) {
        console.error('加载数据失败:', e);
    }
}

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEYS.BOOKS, JSON.stringify(wordBooks));

        if (currentBookId) {
            localStorage.setItem(STORAGE_KEYS.CURRENT_BOOK_ID, currentBookId);

            localStorage.setItem(
                STORAGE_KEYS.LEARNED_PREFIX + currentBookId,
                JSON.stringify([...learnedWords])
            );

            localStorage.setItem(
                STORAGE_KEYS.APP_STATE_PREFIX + currentBookId,
                JSON.stringify({ currentIndex })
            );
        }

        localStorage.setItem(
            STORAGE_KEYS.SETTINGS,
            JSON.stringify({
                rate: speechRate,
                profileKey: currentVoiceProfileKey,
                systemVoiceName: selectedSystemVoiceName
            })
        );
    } catch (e) {
        console.error('保存数据失败:', e);
    }
}

// =====================
//   工具函数
// =====================

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function highlightVowels(word) {
    return word.replace(/[aeiou]/gi, m => `<span class="vowel">${m}</span>`);
}

function updateSpeedButtonText() {
    const btn = document.getElementById('speedBtn');
    if (!btn) return;

    if (speechRate < 1) btn.textContent = "稍慢";
    else if (speechRate === 1) btn.textContent = "正常速度";
    else if (speechRate <= 1.3) btn.textContent = "稍快";
    else btn.textContent = "快速";
}

// =====================
//   单词显示
// =====================

function updateWordDisplay() {
    const englishEl = document.getElementById('englishWord');
    const phoneticEl = document.getElementById('phonetic');
    const chineseEl = document.getElementById('chineseMeaning');
    const idxEl = document.getElementById('currentIndex');
    const totalEl = document.getElementById('totalWords');
    const progressEl = document.getElementById('progressText');
    const learnedEl = document.getElementById('learnedCount');
    const nameEl = document.getElementById('currentBookName');
    const countEl = document.getElementById('totalBooksCount');

    if (!currentBook || !wordList.length) {
        englishEl.innerHTML = "暂无单词";
        phoneticEl.textContent = "[请先导入词书]";
        chineseEl.textContent = "请从“导入单词”页面添加词书";
        idxEl.textContent = "0";
        totalEl.textContent = "0";
        progressEl.textContent = "0/0";
        learnedEl.textContent = "0";
        nameEl.textContent = "未选择";
        countEl.textContent = wordBooks.length.toString();
        return;
    }

    if (currentIndex < 0) currentIndex = 0;
    if (currentIndex >= wordList.length) currentIndex = wordList.length - 1;

    const w = wordList[currentIndex];

    englishEl.innerHTML = highlightVowels(w.word);
    phoneticEl.textContent = w.phonetic || "";
    chineseEl.textContent = w.chinese || "";

    idxEl.textContent = (currentIndex + 1).toString();
    totalEl.textContent = wordList.length.toString();
    progressEl.textContent = `${currentIndex + 1}/${wordList.length}`;
    learnedEl.textContent = learnedCount.toString();
    nameEl.textContent = currentBook.name || "未命名词书";
    countEl.textContent = wordBooks.length.toString();

    if (!learnedWords.has(currentIndex)) {
        learnedWords.add(currentIndex);
        learnedCount = learnedWords.size;
        saveData();
    }

    refreshWordListActiveItem();
}

// =====================
//   朗读功能
// =====================

function speakWord() {
    if (!speech) return alert("浏览器不支持语音功能");

    if (!currentBook || !wordList.length) {
        alert("请先选择词书");
        return;
    }

    const w = wordList[currentIndex];
    if (!w) return;

    speech.cancel();

    const profile = getCurrentVoiceProfile();
    const baseRate = profile.rate * speechRate;
    const pitch = profile.pitch;
    const volume = profile.volume;
    const lang = profile.lang;

    // 选择 voice
    const voices = availableVoices.length ? availableVoices : speech.getVoices();
    let voice = null;

    if (selectedSystemVoiceName) {
        voice = voices.find(v => v.name === selectedSystemVoiceName) || null;
    }
    if (!voice) {
        voice = voices.find(v => v.lang === lang) ||
                voices.find(v => /^en/i.test(v.lang)) ||
                voices[0];
    }

    // 朗读步骤
    const u1 = new SpeechSynthesisUtterance(w.word);
    const u2 = new SpeechSynthesisUtterance(w.word);
    const u3 = new SpeechSynthesisUtterance(w.word.split('').join(' '));

    [u1, u2, u3].forEach((u, i) => {
        u.lang = lang;
        u.pitch = pitch;
        u.volume = volume;
        u.rate = baseRate * (i === 0 ? 0.95 : i === 2 ? 0.7 : 1);
        if (voice) u.voice = voice;
    });

    const meaning = (w.chinese || "").split(/[；;。]/)[0];
    const u4 = new SpeechSynthesisUtterance(meaning);
    u4.lang = "zh-CN";
    u4.pitch = pitch;
    u4.rate = baseRate * 0.9;
    u4.volume = volume;

    u4.onend = () => {
        if (autoPlayMode) {
            setTimeout(() => {
                nextWord();
                speakWord();
            }, 700);
        }
    };

    speech.speak(u1);
    speech.speak(u2);
    speech.speak(u3);
    speech.speak(u4);
}

// 自动播放
function toggleAutoPlay() {
    if (!currentBook || !wordList.length) return;

    autoPlayMode = !autoPlayMode;
    const btn = document.getElementById("autoBtn");

    if (autoPlayMode) {
        btn.innerHTML = `<i class="fas fa-pause icon"></i> 停止自动`;
        btn.classList.add("auto-playing");
        if (!speech.speaking) speakWord();
    } else {
        btn.innerHTML = `<i class="fas fa-sync-alt icon"></i> 自动播放`;
        btn.classList.remove("auto-playing");
        speech.cancel();
    }
}

// 切换语速
function toggleSpeechRate() {
    if (speechRate === 0.9) speechRate = 1.0;
    else if (speechRate === 1.0) speechRate = 1.3;
    else if (speechRate === 1.3) speechRate = 1.6;
    else speechRate = 0.9;

    updateSpeedButtonText();
    saveData();
}

// =====================
//   词导航
// =====================

function nextWord() {
    if (!wordList.length) return;
    currentIndex = (currentIndex + 1) % wordList.length;
    updateWordDisplay();
    saveData();
}

function prevWord() {
    if (!wordList.length) return;
    currentIndex = (currentIndex - 1 + wordList.length) % wordList.length;
    updateWordDisplay();
    saveData();
}

function goToWord(i) {
    if (!wordList.length || i < 0 || i >= wordList.length) return;
    currentIndex = i;
    updateWordDisplay();
    saveData();
}
// =====================
//   搜索单词
// =====================

function searchWord() {
    if (!currentBook || !wordList.length) {
        alert("请先选择词书");
        return;
    }

    const input = document.getElementById("searchInput");
    const value = input.value.trim();
    if (!value) return;

    // 如果是编号
    const num = parseInt(value, 10);
    if (!isNaN(num) && num >= 1 && num <= wordList.length) {
        goToWord(num - 1);
        input.value = "";
        return;
    }

    const keyword = value.toLowerCase();

    // 精确匹配
    for (let i = 0; i < wordList.length; i++) {
        if (wordList[i].word.toLowerCase() === keyword) {
            goToWord(i);
            input.value = "";
            return;
        }
    }

    // 英文部分匹配
    for (let i = 0; i < wordList.length; i++) {
        if (wordList[i].word.toLowerCase().includes(keyword)) {
            goToWord(i);
            input.value = "";
            return;
        }
    }

    // 中文匹配
    for (let i = 0; i < wordList.length; i++) {
        if (wordList[i].chinese.includes(value)) {
            goToWord(i);
            input.value = "";
            return;
        }
    }

    alert("未找到匹配单词");
}

// =====================
//   导入单词
// =====================

function parseWordText(text) {
    const lines = text.split("\n");
    const results = [];

    for (let raw of lines) {
        raw = raw.trim();
        if (!raw) continue;

        // 提取音标
        let phonetic = "";
        const m = raw.match(/\[[^\]]+\]/);
        if (m) {
            phonetic = m[0].replace(/\s+/g, "");
            raw = raw.replace(m[0], "").trim();
        }

        // 拆分
        const parts = raw.split(/\s+/);
        if (parts.length < 2) continue;

        let word, chinese;

        if (/^\d+$/.test(parts[0])) {
            if (parts.length < 3) continue;
            word = parts[1];
            chinese = parts.slice(2).join(" ");
        } else {
            word = parts[0];
            chinese = parts.slice(1).join(" ");
        }

        if (!/^[A-Za-z][A-Za-z'\-]*$/.test(word)) continue;
        if (!chinese) continue;

        results.push({ word, phonetic, chinese });
    }

    return results;
}

function importWords() {
    const textarea = document.getElementById("importTextarea");
    const text = textarea.value.trim();

    if (!text) {
        showImportStatus("请输入单词内容", "error");
        return;
    }

    const parsed = parseWordText(text);

    if (parsed.length === 0) {
        showImportStatus("未识别到有效单词，请检查格式", "error");
        return;
    }

    if (parsed.length > 10000) {
        showImportStatus("超过 10000 行，仅导入前 10000 行", "error");
        parsed.splice(10000);
    }

    tempImportedWords = parsed;
    showBookNameModal();
}

function showImportStatus(msg, type) {
    const el = document.getElementById("importStatus");
    el.textContent = msg;
    el.className = "import-status " + type;
    setTimeout(() => el.className = "import-status", 5000);
}

function clearImport() {
    document.getElementById("importTextarea").value = "";
}

function loadDefaultWords() {
    const t =
`1 think [θɪŋk] 想；思考
2 mean [miːn] 意思是；意指
3 thought [θɔːt] think 的过去式
4 guy [ɡaɪ] 家伙；人
5 kind [kaɪnd] 种类；善良
6 might [maɪt] 可能；may 的过去式
7 mind [maɪnd] 介意；头脑
8 enough [ɪnʌf] 足够
9 own [əʊn] 拥有
10 course [kɔːrs] 课程；过程`;

    document.getElementById("importTextarea").value = t;
    showImportStatus("已加载示例单词", "success");
}

// =====================
//   词书管理
// =====================

function saveBook(name) {
    name = name.trim();
    if (!name) {
        alert("词书名称不能为空");
        return;
    }

    if (!tempImportedWords.length) {
        alert("没有可保存的内容");
        return;
    }

    const newBook = {
        id: generateId(),
        name,
        words: tempImportedWords,
        wordCount: tempImportedWords.length,
        createdAt: new Date().toISOString(),
        lastUsed: new Date().toISOString()
    };

    wordBooks.push(newBook);

    currentBookId = newBook.id;
    currentBook = newBook;
    wordList = newBook.words;
    currentIndex = 0;
    learnedWords = new Set();
    learnedCount = 0;

    saveData();
    renderBooksList();
    updateWordDisplay();
    showImportStatus(`成功创建词书“${name}”`, "success");

    tempImportedWords = [];
    closeBookNameModal();
    document.getElementById("importTextarea").value = "";

    switchTab("study");
}

function renderBooksList() {
    const container = document.getElementById("booksContainer");
    const empty = document.getElementById("noBooksMessage");
    container.innerHTML = "";

    if (!wordBooks.length) {
        empty.style.display = "block";
        container.appendChild(empty);
        return;
    }

    empty.style.display = "none";

    const list = [...wordBooks].sort(
        (a, b) => new Date(b.lastUsed) - new Date(a.lastUsed)
    );

    list.forEach(book => {
        const active = book.id === currentBookId;

        const learnedData = localStorage.getItem(STORAGE_KEYS.LEARNED_PREFIX + book.id);
        const learnedCount = learnedData ? JSON.parse(learnedData).length : 0;

        const percent = book.wordCount
            ? Math.round((learnedCount / book.wordCount) * 100)
            : 0;

        const div = document.createElement("div");
        div.className = "book-card" + (active ? " active" : "");

        div.innerHTML = `
            <div class="book-card-header">
                <div class="book-icon"><i class="fas fa-book"></i></div>
                <div>
                    <div class="book-name">${book.name}</div>
                    <div class="book-info">${book.wordCount} 个单词 | 创建于 ${new Date(book.createdAt).toLocaleDateString()}</div>
                </div>
            </div>

            <div class="book-stats">
                <div class="book-stat">
                    <div class="book-stat-value">${book.wordCount}</div>
                    <div class="book-stat-label">单词总数</div>
                </div>
                <div class="book-stat">
                    <div class="book-stat-value">${learnedCount}</div>
                    <div class="book-stat-label">已学习</div>
                </div>
                <div class="book-stat">
                    <div class="book-stat-value">${percent}%</div>
                    <div class="book-stat-label">进度</div>
                </div>
            </div>

            <div class="book-actions">
                <button class="book-action-btn use-book-btn" data-book-id="${book.id}">
                    <i class="fas fa-play-circle"></i> 使用此词书
                </button>
                <button class="book-action-btn delete delete-book-btn" data-book-id="${book.id}">
                    <i class="fas fa-trash"></i> 删除
                </button>
            </div>
        `;

        container.appendChild(div);
    });
}

function useBook(id) {
    const book = wordBooks.find(b => b.id === id);
    if (!book) return;

    currentBookId = book.id;
    currentBook = book;
    wordList = book.words;
    currentIndex = 0;

    const learnedData = localStorage.getItem(STORAGE_KEYS.LEARNED_PREFIX + book.id);
    learnedWords = learnedData ? new Set(JSON.parse(learnedData)) : new Set();
    learnedCount = learnedWords.size;

    book.lastUsed = new Date().toISOString();

    saveData();
    renderBooksList();
    updateWordDisplay();
    switchTab("study");
}

function deleteBook(id) {
    const book = wordBooks.find(b => b.id === id);
    if (!book) return;

    if (!confirm(`确定要删除词书“${book.name}”吗？`))
        return;

    wordBooks = wordBooks.filter(b => b.id !== id);
    localStorage.removeItem(STORAGE_KEYS.LEARNED_PREFIX + id);
    localStorage.removeItem(STORAGE_KEYS.APP_STATE_PREFIX + id);

    if (currentBookId === id) {
        if (wordBooks.length) {
            const b = wordBooks[0];
            currentBookId = b.id;
            currentBook = b;
            wordList = b.words;
            currentIndex = 0;

            const ld = localStorage.getItem(STORAGE_KEYS.LEARNED_PREFIX + b.id);
            learnedWords = ld ? new Set(JSON.parse(ld)) : new Set();
            learnedCount = learnedWords.size;
        } else {
            currentBookId = null;
            currentBook = null;
            wordList = [];
            currentIndex = 0;
            learnedWords = new Set();
            learnedCount = 0;
        }
    }

    saveData();
    renderBooksList();
    updateWordDisplay();
}
// =====================
//   标签页切换
// =====================

function switchTab(tabId) {
    const btns = document.querySelectorAll(".tab-btn");
    const panels = document.querySelectorAll(".tab-content");

    btns.forEach(btn => {
        btn.classList.toggle("active", btn.dataset.tab === tabId);
    });

    panels.forEach(p => {
        p.classList.toggle("active", p.id === tabId);
    });
}

// =====================
//   单词列表弹窗
// =====================

function showWordListModal() {
    if (!currentBook || !wordList.length) {
        alert("请先选择词书");
        return;
    }

    const modal = document.getElementById("wordListModal");
    const grid = document.getElementById("wordListGrid");
    modal.style.display = "block";
    grid.innerHTML = "";

    wordList.forEach((item, index) => {
        const div = document.createElement("div");
        div.className = "word-item" + (index === currentIndex ? " active" : "");
        div.dataset.index = index;

        div.innerHTML = `
            <div class="word-item-number">#${index + 1}</div>
            <div class="word-item-word">${item.word}</div>
            <div class="word-item-meaning">${item.chinese}</div>
        `;

        grid.appendChild(div);
    });
}

function closeWordListModal() {
    document.getElementById("wordListModal").style.display = "none";
}

function refreshWordListActiveItem() {
    const items = document.querySelectorAll(".word-item");
    items.forEach(item => {
        const idx = Number(item.dataset.index);
        item.classList.toggle("active", idx === currentIndex);
    });
}

// =====================
//   词书命名弹窗
// =====================

function showBookNameModal() {
    const modal = document.getElementById("bookNameModal");
    const input = document.getElementById("bookNameInput");

    modal.style.display = "block";
    input.value = "";
    input.focus();
}

function closeBookNameModal() {
    const modal = document.getElementById("bookNameModal");
    modal.style.display = "none";
    tempImportedWords = [];
}

// =====================
//   事件绑定
// =====================

function bindEvents() {
    // 标签切换
    document.querySelectorAll(".tab-btn").forEach(btn => {
        btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // 播放单词
    document.getElementById("playBtn").addEventListener("click", speakWord);

    // 自动播放
    document.getElementById("autoBtn").addEventListener("click", toggleAutoPlay);

    // 上下一个
    document.getElementById("prevBtn").addEventListener("click", prevWord);
    document.getElementById("nextBtn").addEventListener("click", nextWord);

    // 语速切换
    document.getElementById("speedBtn").addEventListener("click", toggleSpeechRate);

    // 搜索
    const searchInput = document.getElementById("searchInput");
    document.getElementById("searchBtn").addEventListener("click", searchWord);
    searchInput.addEventListener("keydown", e => {
        if (e.key === "Enter") searchWord();
    });

    // 导入
    document.getElementById("importBtn").addEventListener("click", importWords);
    document.getElementById("clearImportBtn").addEventListener("click", clearImport);
    document.getElementById("loadDefaultBtn").addEventListener("click", loadDefaultWords);

    // 词书命名
    document.getElementById("saveBookBtn").addEventListener("click", () => {
        saveBook(document.getElementById("bookNameInput").value);
    });
    document.getElementById("cancelBookBtn").addEventListener("click", closeBookNameModal);
    document.getElementById("closeBookNameModal").addEventListener("click", closeBookNameModal);

    // 词书列表按钮（事件委托）
    document.getElementById("booksContainer").addEventListener("click", e => {
        const useBtn = e.target.closest(".use-book-btn");
        const delBtn = e.target.closest(".delete-book-btn");

        if (useBtn) useBook(useBtn.dataset.bookId);
        if (delBtn) deleteBook(delBtn.dataset.bookId);
    });

    // 单词列表
    document.getElementById("showWordListBtn").addEventListener("click", showWordListModal);
    document.getElementById("closeModal").addEventListener("click", closeWordListModal);

    document.getElementById("wordListGrid").addEventListener("click", e => {
        const item = e.target.closest(".word-item");
        if (!item) return;
        goToWord(Number(item.dataset.index));
        closeWordListModal();
    });

    // 背景关闭弹窗
    document.getElementById("bookNameModal").addEventListener("click", e => {
        if (e.target.id === "bookNameModal") closeBookNameModal();
    });

    document.getElementById("wordListModal").addEventListener("click", e => {
        if (e.target.id === "wordListModal") closeWordListModal();
    });
}

// =======================
//   主题系统（10 套皮肤）
// =======================

const themes = {
    warm: {
        name: "暖系学习本",
        vars: {
            "--bg-color": "#fdf6ec",
            "--text-color": "#5a4a42",
            "--card-bg": "#fff9f2",
            "--accent-color": "#ffb8a3",
            "--button-bg": "#ffd3c2",
            "--button-text": "#5a4a42",
            "--border-color": "#e0c9a6",
            "--shadow-color": "rgba(0,0,0,0.1)"
        }
    },
    manga: {
        name: "漫画分镜风",
        vars: {
            "--bg-color": "#f9f9f9",
            "--text-color": "#222",
            "--card-bg": "#ffffff",
            "--accent-color": "#64B5F6",
            "--button-bg": "#FFD54F",
            "--button-text": "#111",
            "--border-color": "#444",
            "--shadow-color": "rgba(0,0,0,0.2)"
        }
    },
    minimal: {
        name: "极简学习室",
        vars: {
            "--bg-color": "#FAFAFA",
            "--text-color": "#333",
            "--card-bg": "#FFFFFF",
            "--accent-color": "#42A5F5",
            "--button-bg": "#E3F2FD",
            "--button-text": "#333",
            "--border-color": "#E0E0E0",
            "--shadow-color": "rgba(0,0,0,0.05)"
        }
    },
    vintage: {
        name: "复古牛皮纸",
        vars: {
            "--bg-color": "#F2E3C6",
            "--text-color": "#5D4037",
            "--card-bg": "#F8EBD8",
            "--accent-color": "#A14D4D",
            "--button-bg": "#E8CBA8",
            "--button-text": "#5D4037",
            "--border-color": "#C2A67E",
            "--shadow-color": "rgba(80,60,40,0.2)"
        }
    },
    cyber: {
        name: "赛博学习舱",
        vars: {
            "--bg-color": "#0D1021",
            "--text-color": "#E0F7FA",
            "--card-bg": "#121530",
            "--accent-color": "#00E5FF",
            "--button-bg": "#1A237E",
            "--button-text": "#E0F7FA",
            "--border-color": "#00E5FF",
            "--shadow-color": "rgba(0,255,255,0.2)"
        }
    },
    candy: {
        name: "软萌糖果风",
        vars: {
            "--bg-color": "#FFE4EC",
            "--text-color": "#5A4A42",
            "--card-bg": "#FFF9FB",
            "--accent-color": "#FFB6C1",
            "--button-bg": "#F8BBD0",
            "--button-text": "#5A4A42",
            "--border-color": "#F48FB1",
            "--shadow-color": "rgba(255,105,180,0.15)"
        }
    },
    forest: {
        name: "森林书屋",
        vars: {
            "--bg-color": "#F5E9DD",
            "--text-color": "#2E7D32",
            "--card-bg": "#FFFDF7",
            "--accent-color": "#558B2F",
            "--button-bg": "#C8E6C9",
            "--button-text": "#1B5E20",
            "--border-color": "#81C784",
            "--shadow-color": "rgba(50,100,50,0.15)"
        }
    },
    ocean: {
        name: "海面清晨",
        vars: {
            "--bg-color": "#E3F2FD",
            "--text-color": "#29434E",
            "--card-bg": "#FFFFFF",
            "--accent-color": "#26C6DA",
            "--button-bg": "#B3E5FC",
            "--button-text": "#29434E",
            "--border-color": "#81D4FA",
            "--shadow-color": "rgba(38,198,218,0.15)"
        }
    },
    classroom: {
        name: "小学卡通课堂",
        vars: {
            "--bg-color": "#FFF8E1",
            "--text-color": "#37474F",
            "--card-bg": "#FFFFFF",
            "--accent-color": "#FFCDD2",
            "--button-bg": "#BBDEFB",
            "--button-text": "#212121",
            "--border-color": "#90A4AE",
            "--shadow-color": "rgba(0,0,0,0.1)"
        }
    },
    exam: {
        name: "考试冲刺模式",
        vars: {
            "--bg-color": "#F5F5F5",
            "--text-color": "#1A237E",
            "--card-bg": "#FFFFFF",
            "--accent-color": "#1565C0",
            "--button-bg": "#E3F2FD",
            "--button-text": "#1A237E",
            "--border-color": "#90CAF9",
            "--shadow-color": "rgba(0,0,50,0.1)"
        }
    }
};

// 当前主题
let currentThemeKey = localStorage.getItem("theme") || "warm";

// 应用主题
function applyTheme(key) {
    const theme = themes[key];
    if (!theme) return;

    currentThemeKey = key;

    Object.entries(theme.vars).forEach(([k, v]) => {
        document.documentElement.style.setProperty(k, v);
    });

    localStorage.setItem("theme", key);
}

// 加载主题选择器
function loadThemeSelectOptions() {
    const container = document.createElement("div");
    container.className = "theme-select-container";

    const label = document.createElement("label");
    label.textContent = "主题皮肤：";

    const select = document.createElement("select");
    select.id = "themeSelect";

    for (const k in themes) {
        const opt = document.createElement("option");
        opt.value = k;
        opt.textContent = themes[k].name;
        if (k === currentThemeKey) opt.selected = true;
        select.appendChild(opt);
    }

    select.addEventListener("change", e => {
        applyTheme(e.target.value);
        showThemeToast(`已切换为：${themes[e.target.value].name}`);
    });

    container.appendChild(label);
    container.appendChild(select);

    document.body.prepend(container);
}

// 主题提示
function showThemeToast(msg) {
    let t = document.getElementById("themeToast");
    if (!t) {
        t = document.createElement("div");
        t.id = "themeToast";
        t.style.position = "fixed";
        t.style.bottom = "30px";
        t.style.left = "50%";
        t.style.transform = "translateX(-50%)";
        t.style.background = "rgba(50,50,50,0.85)";
        t.style.color = "#fff";
        t.style.padding = "8px 14px";
        t.style.borderRadius = "8px";
        t.style.fontSize = "14px";
        t.style.zIndex = "9999";
        t.style.transition = "opacity .3s";
        document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = "1";
    setTimeout(() => t.style.opacity = "0", 2000);
}
