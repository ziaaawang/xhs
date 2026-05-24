// ===== 状态管理 =====
const state = {
    images: [],          // { file, url }
    category: 'couple',    // 'home' | 'couple'
    noteType: 'couple-daily',
    style: '甜蜜日常',
    titleStyle: 'excited',
    currentSlide: 0,
    currentNoteId: null,  // 当前正在编辑的已保存笔记ID
    dragIndex: null,      // 拖拽源索引
};

// ===== DOM =====
const $ = (sel) => document.querySelector(sel);
const uploadArea = $('#uploadArea');
const fileInput = $('#fileInput');
const imageGrid = $('#imageGrid');
const uploadPlaceholder = $('#uploadPlaceholder');
const generateBtn = $('#generateBtn');
const copyBtn = $('#copyBtn');
const resetBtn = $('#resetBtn');
const saveNoteBtn = $('#saveNoteBtn');
const saveHouseInfoBtn = $('#saveHouseInfoBtn');
const carouselPreview = $('#carouselPreview');
const previewTitle = $('#previewTitle');
const previewBody = $('#previewBody');
const previewTags = $('#previewTags');
const textOutput = $('#textOutput');
const textContent = $('#textContent');
const toast = $('#toast');
const historyOverlay = $('#historyOverlay');
const historyDrawer = $('#historyDrawer');
const drawerClose = $('#drawerClose');
const drawerBody = $('#drawerBody');
const historyFab = $('#historyFab');
const fabCount = $('#fabCount');

const saveCoupleInfoBtn = $('#saveCoupleInfoBtn');

// ===== localStorage Keys =====
const STORAGE_HOUSE_INFO = 'xhs_house_info';
const STORAGE_COUPLE_INFO = 'xhs_couple_info';
const STORAGE_BLOGGERS = 'xhs_bloggers';
const STORAGE_NOTES = 'xhs_saved_notes';
const STORAGE_API_KEY = 'xhs_api_key';
const STORAGE_API_BASE = 'xhs_api_base';
const STORAGE_MODEL = 'xhs_model';

// ===== API Key 管理 =====
function loadApiKey() {
    const key = localStorage.getItem(STORAGE_API_KEY) || '';
    const base = localStorage.getItem(STORAGE_API_BASE) || '';
    const model = localStorage.getItem(STORAGE_MODEL) || '';
    $('#apiKeyInput').value = key;
    $('#apiBaseInput').value = base;
    $('#modelInput').value = model;
    if (key) {
        $('#saveApiKeyBtn').textContent = '✅ 已保存';
        $('#saveApiKeyBtn').classList.add('saved');
    }
}

$('#saveApiKeyBtn').addEventListener('click', () => {
    const key = $('#apiKeyInput').value.trim();
    const base = $('#apiBaseInput').value.trim();
    const model = $('#modelInput').value.trim();
    localStorage.setItem(STORAGE_API_KEY, key);
    localStorage.setItem(STORAGE_API_BASE, base);
    localStorage.setItem(STORAGE_MODEL, model);
    $('#saveApiKeyBtn').textContent = '✅ 已保存';
    $('#saveApiKeyBtn').classList.add('saved');
    showToast(key ? 'API 设置已保存' : 'API Key 已清除');
});

$('#apiKeyInput').addEventListener('input', () => {
    $('#saveApiKeyBtn').textContent = '💾 保存Key';
    $('#saveApiKeyBtn').classList.remove('saved');
});

$('#apiBaseInput').addEventListener('input', () => {
    $('#saveApiKeyBtn').textContent = '💾 保存Key';
    $('#saveApiKeyBtn').classList.remove('saved');
});

$('#modelInput').addEventListener('input', () => {
    $('#saveApiKeyBtn').textContent = '💾 保存Key';
    $('#saveApiKeyBtn').classList.remove('saved');
});

// ===== 房屋信息持久化 =====
function loadHouseInfo() {
    try {
        const saved = localStorage.getItem(STORAGE_HOUSE_INFO);
        if (!saved) return;
        const info = JSON.parse(saved);
        if (info.area) $('#area').value = info.area;
        if (info.city) $('#city').value = info.city;
        if (info.layout) $('#layout').value = info.layout;
        if (info.cost) $('#cost').value = info.cost;
        saveHouseInfoBtn.textContent = '✅ 已保存';
        saveHouseInfoBtn.classList.add('saved');
    } catch (e) {}
}

function saveHouseInfo() {
    const info = {
        area: $('#area').value,
        city: $('#city').value,
        layout: $('#layout').value,
        cost: $('#cost').value,
    };
    localStorage.setItem(STORAGE_HOUSE_INFO, JSON.stringify(info));
    saveHouseInfoBtn.textContent = '✅ 已保存';
    saveHouseInfoBtn.classList.add('saved');
    showToast('房屋信息已保存');
}

saveHouseInfoBtn.addEventListener('click', saveHouseInfo);

// 输入变化时重置保存状态提示
['area', 'city', 'layout', 'cost'].forEach(id => {
    $(`#${id}`).addEventListener('input', () => {
        saveHouseInfoBtn.textContent = '💾 保存信息';
        saveHouseInfoBtn.classList.remove('saved');
    });
});

// ===== 图片压缩工具 =====
function compressImage(src, maxWidth = 800, quality = 0.7) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            let w = img.width, h = img.height;
            if (w > maxWidth) {
                h = Math.round(h * maxWidth / w);
                w = maxWidth;
            }
            canvas.width = w;
            canvas.height = h;
            canvas.getContext('2d').drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => resolve(null);
        img.src = src;
    });
}

async function imagesToBase64() {
    const results = [];
    for (const img of state.images) {
        const base64 = await compressImage(img.url);
        if (base64) results.push(base64);
    }
    return results;
}

function loadImagesFromBase64(base64List) {
    state.images.forEach(img => { if (img.url.startsWith('blob:')) URL.revokeObjectURL(img.url); });
    state.images = (base64List || []).map(dataUrl => ({ file: null, url: dataUrl }));
    renderImageGrid();
    renderCarousel();
}

// ===== 恋爱基本信息折叠 =====
$('#toggleCoupleInfo').addEventListener('click', () => {
    const body = $('#coupleInfoBody');
    const arrow = $('#toggleCoupleInfo .collapse-arrow');
    const open = body.style.display === 'none';
    body.style.display = open ? '' : 'none';
    arrow.textContent = open ? '▼' : '▶';
});

// ===== 参考博主折叠 =====
$('#toggleBlogger').addEventListener('click', () => {
    const body = $('#bloggerBody');
    const arrow = $('#toggleBlogger .collapse-arrow');
    const open = body.style.display === 'none';
    body.style.display = open ? '' : 'none';
    arrow.textContent = open ? '▼' : '▶';
});

// ===== 恋爱信息持久化 =====
function loadCoupleInfo() {
    try {
        const saved = localStorage.getItem(STORAGE_COUPLE_INFO);
        if (!saved) return;
        const info = JSON.parse(saved);
        if (info.days) $('#coupleDays').value = info.days;
        if (info.city) $('#coupleCity').value = info.city;
        if (info.nick) $('#coupleNick').value = info.nick;
        if (info.anniv) $('#coupleAnniv').value = info.anniv;
        saveCoupleInfoBtn.textContent = '✅ 已保存';
        saveCoupleInfoBtn.classList.add('saved');
    } catch (e) {}
}

function saveCoupleInfo() {
    const info = {
        days: $('#coupleDays').value,
        city: $('#coupleCity').value,
        nick: $('#coupleNick').value,
        anniv: $('#coupleAnniv').value,
    };
    localStorage.setItem(STORAGE_COUPLE_INFO, JSON.stringify(info));
    saveCoupleInfoBtn.textContent = '✅ 已保存';
    saveCoupleInfoBtn.classList.add('saved');
    showToast('恋爱信息已保存');
}

saveCoupleInfoBtn.addEventListener('click', saveCoupleInfo);

['coupleDays', 'coupleCity', 'coupleNick', 'coupleAnniv'].forEach(id => {
    $(`#${id}`).addEventListener('input', () => {
        saveCoupleInfoBtn.textContent = '💾 保存信息';
        saveCoupleInfoBtn.classList.remove('saved');
    });
});

// ===== 参考博主管理 =====
function getBloggers() {
    try { return JSON.parse(localStorage.getItem(STORAGE_BLOGGERS) || '[]'); } catch { return []; }
}

function saveBloggers(list) {
    localStorage.setItem(STORAGE_BLOGGERS, JSON.stringify(list));
}

function renderBloggers() {
    const list = getBloggers();
    const container = $('#bloggerList');
    if (!list.length) {
        container.innerHTML = '<span style="font-size:13px;color:#ccc;">还没有添加参考博主，点击右上角添加</span>';
        return;
    }
    container.innerHTML = list.map((b, i) => {
        const sampleCount = b.samples ? b.samples.split('---').filter(s => s.trim()).length : 0;
        const sampleHint = sampleCount > 0 ? ` · ${sampleCount}篇范文` : '';
        return `
        <div class="blogger-card ${b.selected ? 'active' : ''}" data-index="${i}">
            <div class="blogger-avatar">${b.name.charAt(0)}</div>
            <div class="blogger-detail">
                <div class="blogger-detail-name">${escapeHtml(b.name)}</div>
                <div class="blogger-detail-style">${escapeHtml(b.style || '未描述风格')}${sampleHint}</div>
            </div>
            <button class="blogger-remove" onclick="event.stopPropagation(); removeBlogger(${i})">×</button>
        </div>`;
    }).join('');

    container.querySelectorAll('.blogger-card').forEach(card => {
        card.addEventListener('click', () => toggleBlogger(parseInt(card.dataset.index)));
    });
}

function toggleBlogger(index) {
    const list = getBloggers();
    list.forEach((b, i) => { b.selected = i === index ? !b.selected : false; });
    saveBloggers(list);
    renderBloggers();
}

function removeBlogger(index) {
    const list = getBloggers();
    list.splice(index, 1);
    saveBloggers(list);
    renderBloggers();
    showToast('博主已删除');
}

function getSelectedBlogger() {
    return getBloggers().find(b => b.selected) || null;
}

$('#addBloggerBtn').addEventListener('click', () => {
    $('#bloggerInputArea').style.display = '';
    $('#bloggerName').value = '';
    $('#bloggerStyle').value = '';
    $('#bloggerSamples').value = '';
    $('#bloggerName').focus();
});

$('#bloggerCancelBtn').addEventListener('click', () => {
    $('#bloggerInputArea').style.display = 'none';
});

$('#bloggerSaveBtn').addEventListener('click', () => {
    const name = $('#bloggerName').value.trim();
    const style = $('#bloggerStyle').value.trim();
    const samples = $('#bloggerSamples').value.trim();
    if (!name) { showToast('请输入博主名称'); return; }
    const list = getBloggers();
    if (list.length >= 10) { showToast('最多添加10个博主'); return; }
    list.push({ name, style, samples, selected: false });
    saveBloggers(list);
    renderBloggers();
    $('#bloggerInputArea').style.display = 'none';
    showToast(`已添加「${name}」`);
});

// ===== 大类切换 =====
function switchCategory(cat) {
    state.category = cat;

    document.querySelectorAll('.category-tab').forEach(t => t.classList.toggle('active', t.dataset.category === cat));

    const isHome = cat === 'home';
    $('#sectionHomeTypes').style.display = isHome ? '' : 'none';
    $('#sectionCoupleTypes').style.display = isHome ? 'none' : '';
    $('#sectionHomeStyle').style.display = isHome ? '' : 'none';
    $('#sectionCoupleStyle').style.display = isHome ? 'none' : '';
    $('#sectionHouseInfo').style.display = isHome ? '' : 'none';
    $('#sectionCoupleInfo').style.display = isHome ? 'none' : '';

    // 自动选中该大类的第一个子类型
    const container = isHome ? $('#sectionHomeTypes') : $('#sectionCoupleTypes');
    const allTypeTags = container.querySelectorAll('.type-tag');
    document.querySelectorAll('.type-tag').forEach(t => t.classList.remove('active'));
    if (allTypeTags.length) {
        allTypeTags[0].classList.add('active');
        state.noteType = allTypeTags[0].dataset.type;
    }

    // 自动选中该大类的第一个风格
    const styleContainer = isHome ? $('#sectionHomeStyle') : $('#sectionCoupleStyle');
    const allStyleTags = styleContainer.querySelectorAll('.style-tag');
    document.querySelectorAll('.style-tag').forEach(t => t.classList.remove('active'));
    if (allStyleTags.length) {
        allStyleTags[0].classList.add('active');
        state.style = allStyleTags[0].dataset.style;
    }
}

document.querySelectorAll('.category-tab').forEach(tab => {
    tab.addEventListener('click', () => switchCategory(tab.dataset.category));
});

// ===== 笔记存取 =====
function getSavedNotes() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_NOTES) || '[]');
    } catch { return []; }
}

function setSavedNotes(notes) {
    try {
        localStorage.setItem(STORAGE_NOTES, JSON.stringify(notes));
    } catch (e) {
        showToast('存储空间不足，请删除一些旧笔记');
        return false;
    }
    updateFabCount();
    return true;
}

async function saveCurrentNote() {
    const title = previewTitle.textContent;
    const body = previewBody.textContent;
    const tagsEls = previewTags.querySelectorAll('.xhs-tag');
    const tags = Array.from(tagsEls).map(el => el.textContent);
    const fullText = textContent.innerText;

    if (!title || title === '笔记标题将在这里显示') {
        showToast('请先生成笔记');
        return;
    }

    saveNoteBtn.textContent = '⏳ 保存中...';
    saveNoteBtn.disabled = true;

    const imageData = await imagesToBase64();

    const notes = getSavedNotes();
    const now = new Date().toISOString();

    if (state.currentNoteId) {
        const idx = notes.findIndex(n => n.id === state.currentNoteId);
        if (idx !== -1) {
            notes[idx].title = title;
            notes[idx].body = body;
            notes[idx].tags = tags;
            notes[idx].fullText = fullText;
            notes[idx].noteType = state.noteType;
            notes[idx].style = state.style;
            notes[idx].images = imageData;
            notes[idx].updatedAt = now;
            if (setSavedNotes(notes)) {
                showToast('笔记已更新（含图片）');
            }
            saveNoteBtn.textContent = '💾 保存笔记';
            saveNoteBtn.disabled = false;
            renderHistory();
            return;
        }
    }

    const note = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        title,
        body,
        tags,
        fullText,
        noteType: state.noteType,
        style: state.style,
        images: imageData,
        createdAt: now,
        updatedAt: now,
    };

    notes.unshift(note);
    if (setSavedNotes(notes)) {
        state.currentNoteId = note.id;
        showToast('笔记已保存（含图片）');
    }
    saveNoteBtn.textContent = '💾 保存笔记';
    saveNoteBtn.disabled = false;
    renderHistory();
}

function deleteNote(id) {
    const notes = getSavedNotes().filter(n => n.id !== id);
    setSavedNotes(notes);
    if (state.currentNoteId === id) state.currentNoteId = null;
    renderHistory();
    showToast('笔记已删除');
}

function loadNote(id) {
    const notes = getSavedNotes();
    const note = notes.find(n => n.id === id);
    if (!note) return;

    state.currentNoteId = note.id;

    previewTitle.textContent = note.title;
    previewBody.textContent = note.body;
    previewTags.innerHTML = (note.tags || []).map(t => `<span class="xhs-tag">${t}</span>`).join('');

    textContent.textContent = note.fullText || `${note.title}\n\n${note.body}\n\n${(note.tags || []).join(' ')}`;
    textOutput.style.display = 'block';

    // 恢复图片
    loadImagesFromBase64(note.images);

    // 恢复大类
    const isCouple = note.noteType && note.noteType.startsWith('couple-');
    switchCategory(isCouple ? 'couple' : 'home');

    // 恢复类型和风格选择
    if (note.noteType) {
        document.querySelectorAll('.type-tag').forEach(t => {
            t.classList.toggle('active', t.dataset.type === note.noteType);
        });
        state.noteType = note.noteType;
    }
    if (note.style) {
        document.querySelectorAll('.style-tag').forEach(t => {
            t.classList.toggle('active', t.dataset.style === note.style);
        });
        state.style = note.style;
    }

    generateBtn.innerHTML = '<span class="btn-icon">✨</span> 重新生成';
    closeDrawer();
    showToast('笔记已加载');
}

saveNoteBtn.addEventListener('click', saveCurrentNote);

// ===== 历史抽屉 =====
function openDrawer() {
    historyOverlay.classList.add('open');
    historyDrawer.classList.add('open');
    renderHistory();
}

function closeDrawer() {
    historyOverlay.classList.remove('open');
    historyDrawer.classList.remove('open');
}

historyFab.addEventListener('click', openDrawer);
historyOverlay.addEventListener('click', closeDrawer);
drawerClose.addEventListener('click', closeDrawer);

function formatTime(iso) {
    const d = new Date(iso);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const TYPE_LABELS = {
    'home-tour': '全屋展示', 'before-after': '前后对比', 'good-things': '好物推荐',
    'experience': '经验分享', 'unboxing': '开箱测评', 'moving': '乔迁记录',
    'couple-daily': '情侣日常', 'couple-travel': '旅行记录', 'couple-engage': '订婚/求婚',
    'couple-wedding': '结婚记录', 'couple-vlog': '日常Vlog',
};

function renderHistory() {
    const notes = getSavedNotes();

    if (notes.length === 0) {
        drawerBody.innerHTML = '<div class="empty-history">还没有保存的笔记</div>';
        return;
    }

    drawerBody.innerHTML = notes.map(note => {
        const hasImages = note.images && note.images.length > 0;
        const thumbHtml = hasImages
            ? `<div class="history-card-thumb"><img src="${note.images[0]}" alt=""><span class="thumb-count">${note.images.length}张</span></div>`
            : '';
        return `
        <div class="history-card" data-id="${note.id}">
            <div class="history-card-top">
                ${thumbHtml}
                <div class="history-card-info">
                    <div class="history-card-title">${escapeHtml(note.title)}</div>
                    <div class="history-card-meta">
                        <span class="history-meta-tag">${TYPE_LABELS[note.noteType] || note.noteType || '-'}</span>
                        <span class="history-meta-tag">${escapeHtml(note.style || '-')}</span>
                    </div>
                    <div class="history-card-preview">${escapeHtml(note.body || '').slice(0, 80)}</div>
                </div>
            </div>
            <div class="history-card-footer">
                <span class="history-card-time">${formatTime(note.updatedAt || note.createdAt)}</span>
                <div class="history-card-actions">
                    <button onclick="event.stopPropagation(); copyNoteText('${note.id}')">复制</button>
                    <button class="delete-btn" onclick="event.stopPropagation(); deleteNote('${note.id}')">删除</button>
                </div>
            </div>
        </div>`;
    }).join('');

    drawerBody.querySelectorAll('.history-card').forEach(card => {
        card.addEventListener('click', () => loadNote(card.dataset.id));
    });
}

function copyNoteText(id) {
    const notes = getSavedNotes();
    const note = notes.find(n => n.id === id);
    if (!note) return;
    const text = note.fullText || `${note.title}\n\n${note.body}\n\n${(note.tags || []).join(' ')}`;
    navigator.clipboard.writeText(text).then(() => showToast('文案已复制')).catch(() => showToast('复制失败'));
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function updateFabCount() {
    const count = getSavedNotes().length;
    if (count > 0) {
        fabCount.textContent = count;
        fabCount.style.display = 'flex';
    } else {
        fabCount.style.display = 'none';
    }
}

// ===== 图片上传 =====
uploadArea.addEventListener('click', (e) => {
    if (e.target.closest('.remove-btn')) return;
    fileInput.click();
});

uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = '#ff6b81';
    uploadArea.style.background = '#fff5f5';
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.style.borderColor = '';
    uploadArea.style.background = '';
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.style.borderColor = '';
    uploadArea.style.background = '';
    handleFiles(e.dataTransfer.files);
});

fileInput.addEventListener('change', () => {
    handleFiles(fileInput.files);
    fileInput.value = '';
});

function handleFiles(files) {
    const remaining = 9 - state.images.length;
    if (remaining <= 0) {
        showToast('最多上传9张图片');
        return;
    }

    const toAdd = Array.from(files).slice(0, remaining);
    toAdd.forEach((file) => {
        if (!file.type.startsWith('image/')) return;
        const url = URL.createObjectURL(file);
        state.images.push({ file, url });
    });

    renderImageGrid();
    renderCarousel();
}

function removeImage(index) {
    URL.revokeObjectURL(state.images[index].url);
    state.images.splice(index, 1);
    renderImageGrid();
    renderCarousel();
}

function renderImageGrid() {
    if (state.images.length === 0) {
        uploadPlaceholder.style.display = '';
        imageGrid.style.display = 'none';
        uploadArea.classList.remove('has-images');
        return;
    }

    uploadPlaceholder.style.display = 'none';
    imageGrid.style.display = 'grid';
    uploadArea.classList.add('has-images');

    let html = state.images.map((img, i) => `
        <div class="image-item" draggable="true" data-index="${i}">
            <img src="${img.url}" alt="图${i + 1}">
            <button class="remove-btn" onclick="event.stopPropagation(); removeImage(${i})">×</button>
            <span class="image-index">${i + 1}</span>
        </div>
    `).join('');

    if (state.images.length < 9) {
        html += `<div class="add-more" onclick="event.stopPropagation(); document.getElementById('fileInput').click();">+</div>`;
    }

    imageGrid.innerHTML = html;

    imageGrid.querySelectorAll('.image-item').forEach(item => {
        item.addEventListener('dragstart', (e) => {
            state.dragIndex = parseInt(item.dataset.index);
            item.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
        });
        item.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            item.classList.add('drag-over');
        });
        item.addEventListener('dragleave', () => {
            item.classList.remove('drag-over');
        });
        item.addEventListener('drop', (e) => {
            e.preventDefault();
            item.classList.remove('drag-over');
            const targetIndex = parseInt(item.dataset.index);
            if (state.dragIndex !== null && state.dragIndex !== targetIndex) {
                const [moved] = state.images.splice(state.dragIndex, 1);
                state.images.splice(targetIndex, 0, moved);
                renderImageGrid();
                renderCarousel();
            }
        });
        item.addEventListener('dragend', () => {
            state.dragIndex = null;
            document.querySelectorAll('.image-item').forEach(el => {
                el.classList.remove('dragging', 'drag-over');
            });
        });
    });
}

// ===== 轮播预览 =====
function renderCarousel() {
    if (state.images.length === 0) {
        carouselPreview.innerHTML = `
            <div class="carousel-placeholder">
                <span>📷</span>
                <p>上传图片后预览</p>
            </div>`;
        return;
    }

    const slides = state.images.map((img, i) =>
        `<img class="carousel-slide ${i === 0 ? 'active' : ''}" src="${img.url}" alt="图${i + 1}">`
    ).join('');

    const dots = state.images.map((_, i) =>
        `<div class="carousel-dot ${i === 0 ? 'active' : ''}" data-index="${i}"></div>`
    ).join('');

    carouselPreview.innerHTML = `
        <div class="carousel-container">
            ${slides}
            <button class="carousel-nav carousel-prev" onclick="changeSlide(-1)">‹</button>
            <button class="carousel-nav carousel-next" onclick="changeSlide(1)">›</button>
            <div class="carousel-counter"><span id="slideNum">1</span>/${state.images.length}</div>
            <div class="carousel-dots">${dots}</div>
        </div>`;

    state.currentSlide = 0;
}

function changeSlide(dir) {
    const slides = document.querySelectorAll('.carousel-slide');
    const dots = document.querySelectorAll('.carousel-dot');
    if (!slides.length) return;

    slides[state.currentSlide].classList.remove('active');
    dots[state.currentSlide].classList.remove('active');

    state.currentSlide = (state.currentSlide + dir + slides.length) % slides.length;

    slides[state.currentSlide].classList.add('active');
    dots[state.currentSlide].classList.add('active');
    $('#slideNum').textContent = state.currentSlide + 1;
}

carouselPreview.addEventListener('click', (e) => {
    const dot = e.target.closest('.carousel-dot');
    if (dot) {
        const idx = parseInt(dot.dataset.index);
        const slides = document.querySelectorAll('.carousel-slide');
        const dots = document.querySelectorAll('.carousel-dot');
        slides[state.currentSlide].classList.remove('active');
        dots[state.currentSlide].classList.remove('active');
        state.currentSlide = idx;
        slides[idx].classList.add('active');
        dots[idx].classList.add('active');
        $('#slideNum').textContent = idx + 1;
    }
});

// ===== 类型/风格标签切换 =====
document.querySelectorAll('.type-tag').forEach((tag) => {
    tag.addEventListener('click', () => {
        document.querySelectorAll('.type-tag').forEach(t => t.classList.remove('active'));
        tag.classList.add('active');
        state.noteType = tag.dataset.type;
    });
});

document.querySelectorAll('.style-tag').forEach((tag) => {
    tag.addEventListener('click', () => {
        document.querySelectorAll('.style-tag').forEach(t => t.classList.remove('active'));
        tag.classList.add('active');
        state.style = tag.dataset.style;
    });
});

document.querySelectorAll('input[name="titleStyle"]').forEach((radio) => {
    radio.addEventListener('change', () => {
        state.titleStyle = radio.value;
    });
});

// ===== 笔记内容模板库 =====
const NOTE_TEMPLATES = {
    'home-tour': {
        excited: {
            titles: [
                '杭州{area}｜{style}全屋实拍🏠绝了！',
                '终于装好了！{area}{style}全屋分享✨',
                '天花板级别的{style}！{area}小家太爱了😭',
                '{area}的家也能装出高级感！{style}实拍🔥',
            ],
            body: `历时大半年，我们的小家终于装好啦！！！
整体选择了{style}，温馨感拉满🥹

🏠 房屋信息
📍 {city}
📐 {area}
🏗️ 户型：{layout}
💰 装修花费：{cost}

🪵 全屋亮点
✅ 客厅：大面积原木色+奶油白，视觉上放大了空间
✅ 厨房：做了开放式设计，动线超顺畅
✅ 卧室：落地窗+纱帘，每天醒来心情都很好
✅ 收纳：全屋定制柜体，收纳力max

💡 装修心得
1️⃣ 风格统一最重要，不要东拼西凑
2️⃣ 灯光设计别省钱，氛围感全靠它
3️⃣ 五金一定要买好的，用几年就知道了

{prompt}

这就是我们的小家，虽然不大但每个角落都很喜欢💛
有什么想看的细节评论区告诉我～`,
        },
        calm: {
            titles: [
                '杭州{area}的家｜{style}，终于住进理想的房子',
                '我家{area}｜简单温暖的{style}小家',
                '{style}全屋记录｜{area}的温馨日常',
                '一个人也要好好住｜{area}{style}小家',
            ],
            body: `装修结束，记录一下我们的小家。

📋 基本信息
城市：{city}
面积：{area}
户型：{layout}
花费：{cost}

选了{style}，没有太多复杂的设计，追求的就是住着舒服。

几个自己比较满意的地方：
· 整体色调统一，视觉上很干净
· 客厅没做太多装饰，留白反而更好看
· 卧室做了无主灯设计，很助眠
· 厨房台面选了岩板，好打理

{prompt}

装修是个慢慢调整的过程，入住后还在添置一些小物件。
有问题可以评论区交流～`,
        },
        practical: {
            titles: [
                '{city}{area}装修全纪录｜{style}｜含费用明细',
                '{area}{style}装修清单｜附全屋好物链接🔗',
                '装修总花费{cost}｜{area}{style}全记录📋',
                '{city}｜{area}{style}装修完整攻略',
            ],
            body: `装修完毕，做个完整记录方便大家参考。

【基本信息】
📍 城市：{city}
📐 面积：{area}
🏗️ 户型：{layout}
🎨 风格：{style}
💰 总花费：{cost}

【费用构成】
硬装：约占60%
全屋定制：约占20%
软装家具：约占15%
家电：约占5%

【各空间总结】
▪️ 客厅 — 沙发选了低矮款，视觉更开阔
▪️ 厨房 — 高低台面+大单槽，实用第一
▪️ 卧室 — 衣柜做到顶，能多收纳30%
▪️ 卫生间 — 干湿分离+壁挂马桶

【踩坑提醒】
⚠️ 不要找熟人装修
⚠️ 开关插座一定要多留
⚠️ 美缝别省，选好的

{prompt}

后续还会出单个空间的详细拆解，收藏不迷路📌`,
        },
    },
    'before-after': {
        excited: {
            titles: [
                '前后对比太震撼了😭｜{city}{area}二手房改造',
                '我不允许还有人没看过这个改造！{area}变形记🔥',
                '从破旧二手房到梦中情屋✨{area}{style}',
                '改造前 vs 改造后｜{area}的家判若两房！',
            ],
            body: `这套{city}的二手房改造前后差距也太大了吧😭😭

🏠 改造信息
📍 {city}
📐 {area}
🎨 风格：{style}
💰 装修花费：{cost}

📸 前后对比
客厅：之前是老旧的大白墙+深色地板 → 现在是{style}，温馨感翻倍
厨房：之前又暗又小 → 重新布局后宽敞明亮
卧室：之前毫无设计感 → 现在每天睡在云端☁️
卫生间：之前发霉老旧 → 现在干湿分离超清爽

🛠️ 改造重点
1️⃣ 全屋重新刷漆，颜色选的奶油白
2️⃣ 地板全换成原木色
3️⃣ 拆掉不必要的隔断，空间感翻倍
4️⃣ 灯光全部重做，无主灯设计

{prompt}

改造真的是最有成就感的事！有想看细节的评论告诉我～`,
        },
        calm: {
            titles: [
                '{city}{area}二手房改造记录｜{style}',
                '老房子也能焕然一新｜{area}改造全过程',
                '二手房改造｜从交付到入住的变化',
                '{area}二手房改造｜简单装修也很有质感',
            ],
            body: `记录一下二手房改造的前后变化。

基本情况：
{city}，{area}，{layout}
选的{style}，花了{cost}

改造前的状态不太好，但户型还行，所以决定自己重新装。

主要做了这些改动：
· 全屋重新刷漆，统一色调
· 换了地板和门
· 厨卫全部翻新
· 软装重新搭配

比较满意的变化是客厅的整体氛围，换了浅色系之后空间感完全不一样了。

{prompt}

虽然是二手房但住着真的很舒服，重要的是自己喜欢。`,
        },
        practical: {
            titles: [
                '{area}二手房翻新花费明细｜{style}｜全流程',
                '二手房改造攻略｜{city}{area}｜前后对比+费用',
                '二手房装修踩坑清单｜{area}改造实录',
                '{city}二手房改造全记录｜{area}｜{style}',
            ],
            body: `{area}二手房翻新记录，含前后对比和费用。

【房屋信息】
📍 {city}
📐 {area}
🏗️ 户型：{layout}
🎨 风格：{style}
💰 总花费：{cost}

【改造清单】
✅ 墙面 — 铲除重做，选用奶油白乳胶漆
✅ 地面 — 通铺原木色地板
✅ 厨房 — 整体翻新，重做水电
✅ 卫生间 — 防水重做+干湿分离
✅ 门窗 — 全屋更换
✅ 软装 — 重新搭配

【预算分配建议】
硬装翻新是大头，建议至少留60%预算
厨卫翻新别省钱，关系到日常使用体验
软装可以慢慢添置，不急一步到位

{prompt}

后续出各空间详细拆解，先收藏📌`,
        },
    },
    'good-things': {
        excited: {
            titles: [
                '入住半年！这些家居好物我愿称之为神器✨',
                '后悔没早买！{style}全屋好物清单🛒',
                '闭眼入！这些{style}家具太绝了😭',
                '入住后最满意的10件好物｜{style}',
            ],
            body: `入住之后陆续添置了很多东西，这些是回购率和使用率最高的‼️

🏠 我家信息：{city}，{area}，{style}

🛋️ 客厅好物
1️⃣ 沙发 — xxx（颜值和舒适度并存）
2️⃣ 茶几 — xxx（原木质感太棒了）
3️⃣ 落地灯 — xxx（氛围感神器）

🍳 厨房好物
4️⃣ 收纳架 — xxx（台面终于整洁了）
5️⃣ 锅具 — xxx（颜值在线还好用）

🛏️ 卧室好物
6️⃣ 床品 — xxx（睡眠质量直线上升）
7️⃣ 香薰 — xxx（助眠效果拉满）

{prompt}

有想知道具体链接的姐妹评论区扣🙋‍♀️`,
        },
        calm: {
            titles: [
                '{style}全屋好物分享｜慢慢把家填满',
                '入住后的家居好物｜实用为主',
                '这些家居好物让{area}的家更舒适',
                '我家的{style}好物清单｜真实使用感受',
            ],
            body: `入住后慢慢添置的一些家居好物，都是真实使用后推荐的。

房屋：{city}，{area}，{style}

· 沙发 — 选了低矮款布艺沙发，跟{style}很搭
· 餐桌 — 实木的，越用越有质感
· 灯具 — 客厅无主灯方案，搭配了几个氛围灯
· 收纳 — 藤编收纳筐，好看又实用
· 床品 — 纯棉四件套，舒服最重要

{prompt}

家是慢慢布置的，不用着急一步到位。
有想了解的可以评论问我～`,
        },
        practical: {
            titles: [
                '{style}全屋家具清单｜品牌+价格汇总📋',
                '入住好物清单｜含链接和价格｜{style}',
                '{area}全屋家具家电清单｜总花费公开',
                '{style}必买清单｜这些好物别错过',
            ],
            body: `整理了全屋家具家电清单，含价格参考。

🏠 {city}，{area}，{style}

【客厅】
▪️ 沙发 — 品牌/型号/价格
▪️ 茶几 — 品牌/型号/价格
▪️ 电视柜 — 品牌/型号/价格
▪️ 落地灯 — 品牌/型号/价格

【餐厅】
▪️ 餐桌 — 品牌/型号/价格
▪️ 餐椅 — 品牌/型号/价格

【卧室】
▪️ 床 — 品牌/型号/价格
▪️ 床头柜 — 品牌/型号/价格
▪️ 衣柜 — 全屋定制/价格

【厨房】
▪️ 冰箱 — 品牌/型号/价格
▪️ 洗碗机 — 品牌/型号/价格

{prompt}

以上是主要大件，小件好物后续再出一期。
需要链接的评论区告诉我🔗`,
        },
    },
    'experience': {
        excited: {
            titles: [
                '装修踩坑合集😭花了{cost}的血泪教训！',
                '装了{area}才知道！这些坑千万别踩🚫',
                '装修小白必看！我走过的弯路你别再走了💔',
                '后悔清单TOP10！{style}装修避坑指南🔥',
            ],
            body: `装修完{area}的房子，总结一下踩过的坑，希望大家避开！

🏠 {city}，{area}，{style}

❌ 后悔清单
1️⃣ 插座留少了！！！（客厅至少8-10个）
2️⃣ 厨房没做高低台面，切菜腰疼
3️⃣ 卫生间地漏买便宜的，返味严重
4️⃣ 收纳柜没做到顶，积灰
5️⃣ 没提前规划好智能家居线路

✅ 做对了的
1️⃣ 全屋无主灯设计，氛围感拉满
2️⃣ 厨房做了大单槽
3️⃣ 卧室窗帘选了遮光的
4️⃣ 美缝找了专业的做
5️⃣ 五金都买了好的品牌

{prompt}

装修水太深了，希望我的经验对你有帮助🥹
有问题评论区问我～`,
        },
        calm: {
            titles: [
                '装修经验分享｜{area}{style}的得与失',
                '装完{area}的家，一些真实的感受和建议',
                '新手装修心得｜{city}{area}全屋复盘',
                '装修日记收尾｜那些做对了和后悔的事',
            ],
            body: `{area}的房子装完了，分享一些真实的装修心得。

📋 基本情况
{city}，{area}，{layout}，{style}
花了{cost}，历时约x个月

做对了的事：
· 在装修前做了大量功课，确定了统一的风格方向
· 硬装没省钱，基础做好了后面省心
· 选材自己去建材市场挑的，比网上靠谱
· 全屋定制找了口碑好的本地品牌

有些遗憾的：
· 有些地方可以再多留几个插座
· 部分柜体内部格局可以优化
· 有些软装网购的色差还是有

{prompt}

总的来说还是满意的，毕竟是自己一点点弄起来的家。`,
        },
        practical: {
            titles: [
                '{area}装修全流程避坑指南｜{style}',
                '装修必看！{area}装修经验+避坑清单📋',
                '{city}{area}装修复盘｜含时间线+预算表',
                '新手装修指南｜从0到入住全流程梳理',
            ],
            body: `作为装修小白，从零开始装完{area}的房子，全流程经验分享。

【基本信息】
{city}，{area}，{layout}，{style}，花费{cost}

【装修流程】
1. 前期准备（1-2周）— 量房、确定风格、选装修公司/工长
2. 硬装阶段（2-3个月）— 水电→瓦工→木工→油漆
3. 全屋定制（1-2个月）— 量尺→生产→安装
4. 软装搭配（持续进行）— 家具→窗帘→装饰品

【关键避坑点】
⚠️ 水电改造：一定要到场验收，拍照留档
⚠️ 瓷砖：别只看花色，要看防滑等级
⚠️ 定制柜：注意板材环保等级，至少E0
⚠️ 验收：每个节点都要验收，别等最后

{prompt}

还有什么想了解的评论区问，能帮到大家就好📌`,
        },
    },
    'unboxing': {
        excited: {
            titles: [
                '开箱！{style}新家具到了✨幸福感爆棚！',
                '快递拆到手软！新家好物开箱合集📦',
                '这批新家具太绝了😭{style}拿捏了！',
                '搬家快递开箱Vlog📦每一件都爱到不行！',
            ],
            body: `最近集中到了一批家具快递，开箱开到停不下来📦✨

🏠 新家信息：{city}，{area}，{style}

📦 开箱清单

1️⃣ xxx沙发
到手质感比图片还好！颜色是很正的奶油色
坐感偏软但有支撑，适合躺着追剧
⭐ 推荐指数：★★★★★

2️⃣ xxx餐桌
实木桌面纹理太好看了，每一张都不一样
尺寸刚好，不占空间

3️⃣ xxx床头灯
氛围感利器！暖光模式太舒服了

{prompt}

还有好多没拆的，后续继续更新📦
想知道链接的姐妹评论区扣1️⃣`,
        },
        calm: {
            titles: [
                '新家家具开箱记录｜{style}',
                '慢慢到齐的家具｜{style}开箱分享',
                '新家家具到货｜实物分享和真实感受',
                '开箱日常｜{style}新家慢慢成形了',
            ],
            body: `新家的家具陆续到了，记录一下开箱的实物感受。

我家：{city}，{area}，{style}

这次到了几件：
· 沙发 — 摸起来面料很舒服，颜色跟{style}很搭
· 茶几 — 原木材质，做工不错，有木头自然的纹理
· 餐椅 — 坐着舒适度OK，颜值也在线

整体跟预期差不多，网购家具最怕色差，这次还好。

{prompt}

后面到了新的再继续更新。`,
        },
        practical: {
            titles: [
                '全屋家具开箱测评｜{style}｜含尺寸和价格',
                '家具开箱实测｜好不好用数据说话📋',
                '新家家具到货测评｜优缺点分析',
                '{style}家具开箱合集｜附购买渠道+价格',
            ],
            body: `全屋家具陆续到货，做个开箱测评记录。

🏠 {city}，{area}，{style}

【开箱测评】

▪️ 沙发
品牌：xxx
尺寸：xxx
价格：xxx
优点：颜值高，面料亲肤
缺点：需要定期打理
评分：4.5/5

▪️ 餐桌
品牌：xxx
材质：实木
价格：xxx
优点：质感好，做工精细
缺点：比较重，搬运注意
评分：4/5

{prompt}

后续还有更多家具到货，持续更新中。
需要链接私信或评论📮`,
        },
    },
    'moving': {
        excited: {
            titles: [
                '乔迁之喜🏠终于住进了自己的小家！',
                '搬新家啦！{city}{area}{style}我的梦中情屋✨',
                '从租房到拥有自己的家😭幸福感爆棚！',
                '乔迁打卡🎉{area}{style}小家终于完成了！',
            ],
            body: `终于搬进自己的新家啦！！！激动到想哭😭😭

🏠 新家信息
📍 {city}
📐 {area}
🎨 {style}
💰 装修花费：{cost}

🎉 乔迁记录
搬家那天心情真的太好了，虽然累但是看着一件件家具摆好的样子，觉得一切都值了🥹

最满意的几个瞬间：
✨ 第一次在自己家客厅坐下来喝咖啡
✨ 阳光透过纱帘照进来的样子
✨ 晚上开灯后的温馨氛围
✨ 躺在新床上的那一刻

{prompt}

从看房到装修到搬家，大半年的努力终于有了结果💛
后续会持续分享居家日常，关注我不迷路～`,
        },
        calm: {
            titles: [
                '搬家日记｜{city}{area}的新生活',
                '乔迁记录｜终于住进了自己的{style}小家',
                '入住新家｜{area}的简单生活',
                '新家入住一周｜一些真实感受',
            ],
            body: `搬进新家了，记录一下这个小小的里程碑。

{city}，{area}，{style}

搬家当天其实挺忙碌的，但看着空空的房子慢慢被填满，心里很满足。

入住一段时间后的感受：
· 每天回家看到温暖的灯光就很开心
· 做饭变成了一件有仪式感的事
· 有了自己的空间整个人都松弛了
· 虽然还有些地方没布置完，但不着急

{prompt}

家是慢慢变成"家"的，后续继续分享日常～`,
        },
        practical: {
            titles: [
                '乔迁清单｜搬新家需要准备什么📋',
                '搬家全流程分享｜{city}{area}入住记录',
                '新家入住清单｜搬家前后要做的事',
                '乔迁攻略｜搬家注意事项+采购清单',
            ],
            body: `新家入住，整理了搬家全流程和采购清单供参考。

🏠 {city}，{area}，{style}

【搬家前准备】
✅ 开荒保洁（入住前必做）
✅ 通风除醛（至少3个月）
✅ 检查水电燃气是否正常
✅ 确认家具家电全部到位
✅ 准备搬家打包材料

【入住采购清单】
▪️ 厨房：调料/厨具/清洁用品
▪️ 卫浴：毛巾/洗漱用品/清洁剂
▪️ 卧室：床品/枕头/遮光窗帘
▪️ 日用：垃圾桶/收纳盒/工具箱

【搬家当天流程】
1. 大件家具先进场
2. 电器安装调试
3. 衣物杂物归位
4. 清洁打扫
5. 拍照纪念🎉

{prompt}

有什么遗漏的欢迎评论区补充～`,
        },
    },
    'couple-daily': {
        excited: {
            titles: [
                '恋爱日常｜被偷拍的瞬间也太甜了吧😭',
                '我们的小日子｜平淡但好幸福✨',
                '情侣日常碎片｜每一帧都想截图💛',
                '这就是我想要的爱情的样子🥰',
            ],
            body: `记录一下我俩的日常碎片💛

在一起之后才知道，最好的恋爱状态就是：
一起做饭、一起逛超市、一起窝在沙发上刷手机🥰

✨ 今日份甜蜜
· 早上他/她给我带了咖啡
· 下班后一起散步聊天
· 晚上窝在家看电影
· 睡前还要贴贴

{prompt}

平淡的日子因为有你才闪闪发光💫
喜欢我们的日常记得点赞收藏哦～`,
        },
        calm: {
            titles: [
                '情侣日常｜和你在一起的普通一天',
                '恋爱碎片｜记录我们的小日子',
                '两个人的生活｜简单但很满足',
                '日常记录｜和喜欢的人过喜欢的生活',
            ],
            body: `和你在一起的普通一天。

没有什么特别的安排，就是两个人待在一起。
一起买菜做饭，一起收拾房间，一起发呆。

好像恋爱久了，浪漫变成了另一种样子。
不是玫瑰花和烛光晚餐，
而是"你想吃什么""我来洗碗""早点睡"。

{prompt}

这样的日子，可以一直过下去就好。`,
        },
        practical: {
            titles: [
                '情侣同居日常｜我们的一天这样过',
                '异地变同城后的生活记录📋',
                '情侣生活分享｜同居的真实状态',
                '恋爱日常记录｜两个人的生活流水账',
            ],
            body: `记录一下我俩的日常生活。

【日常安排】
🌅 早上 — 一起起床，简单吃个早餐
🏢 白天 — 各自上班，午休发消息
🌆 下班 — 一起做饭或者出去吃
🌙 晚上 — 散步/看剧/各自玩手机

【相处模式】
· 家务基本对半分
· 周末会安排一次约会
· 吵架了当天就解决
· 各自有独处空间

{prompt}

两个人一起生活，磨合很重要，但开心更重要。`,
        },
    },
    'couple-travel': {
        excited: {
            titles: [
                '和对象去了{city}！这趟旅行太完美了✨',
                '情侣旅行VLOG｜我们的回忆杀来了😭',
                '带对象旅行｜每一站都是心动瞬间💕',
                '这个地方一定要和喜欢的人一起来🥰',
            ],
            body: `和宝贝的旅行记录来啦！！✨

📍 目的地：xxx
🗓️ 时间：x天x夜
💰 人均花费：约xxx元

🗺️ 行程安排
Day1：到达 → 酒店入住 → 逛街觅食
Day2：景点打卡 → 拍照 → 当地美食
Day3：自由活动 → 返程

📸 必打卡
✅ xxx（拍照超出片）
✅ xxx（风景绝了）
✅ xxx（美食必吃）

{prompt}

旅行最棒的不是去哪里，而是和谁一起去💛
下一站准备去xxx，期待！`,
        },
        calm: {
            titles: [
                '和你一起看世界｜旅行碎片记录',
                '情侣旅行日记｜慢慢走过的风景',
                '两个人的旅行｜不赶路的时候最快乐',
                '旅行记录｜和喜欢的人去喜欢的地方',
            ],
            body: `和对象出去走了走，记录一些画面。

去的地方不远，节奏也不快。
没有详细的攻略，走到哪算哪。

印象比较深的几个瞬间：
· 一起在路边吃了一碗当地小吃
· 傍晚散步的时候光线特别好
· 在酒店阳台发呆聊天到很晚
· 他/她偷拍的那些照片意外的好看

{prompt}

旅行的意义大概就是，一起经历一些新的东西。`,
        },
        practical: {
            titles: [
                '情侣旅行攻略｜人均xxx搞定x天x夜📋',
                '带对象旅行全攻略｜行程+花费+避坑',
                '旅行干货｜情侣出行计划模板分享',
                'x天x夜旅行记录｜含详细攻略和花费💰',
            ],
            body: `情侣旅行全记录，含攻略和花费明细。

【基本信息】
📍 目的地：xxx
🗓️ 行程：x天x夜
💰 人均花费：约xxx元
🚄 交通方式：xxx

【花费明细】
交通：xxx元
住宿：xxx元/晚
餐饮：约xxx元/天
门票/体验：xxx元

【行程安排】
Day1：xxx
Day2：xxx
Day3：xxx

【避坑提醒】
⚠️ xxx
⚠️ xxx

{prompt}

攻略就这些，有问题评论区问我～`,
        },
    },
    'couple-engage': {
        excited: {
            titles: [
                '我们订婚啦💍人生新阶段开始了！',
                '订婚快乐🎉从恋人变成未婚夫妻✨',
                'He proposed!💍求婚现场我哭成泪人😭',
                '终于等到这一天💕我们要结婚了！',
            ],
            body: `我们订婚啦！！！💍💍💍

在一起xxx天，终于走到了这一步🥹
求婚/订婚那天真的哭了好几次

💍 订婚记录
📍 地点：xxx
📅 日期：xxx
💐 布置：xxx
🎁 戒指：xxx

💛 最感动的瞬间
他/她单膝跪地的那一刻，感觉所有的等待都值了
说的话很简单，但我会记一辈子

从朋友 → 恋人 → 未婚夫妻
每一步都走得很踏实🥰

{prompt}

谢谢你选择我，接下来的路一起走💛
婚礼筹备中，后续继续更新！`,
        },
        calm: {
            titles: [
                '订婚记录｜人生又翻了新的一页',
                '我们订婚了｜简单但很幸福的一天',
                '求婚记录｜平淡中最珍贵的承诺',
                '订婚日记｜写给我们的纪念',
            ],
            body: `订婚了，记录一下这个重要的日子。

没有很盛大的场面，就是两家人坐在一起吃了顿饭。
但心里知道，从今天开始不一样了。

回忆起在一起的这些日子，
从认识到现在，经历了异地、争吵、磨合，
能走到这一步，觉得很幸运。

感谢家人的支持和祝福，
也感谢对方一直以来的包容和陪伴。

{prompt}

接下来还有很多事情要一起做，
慢慢来，不着急。`,
        },
        practical: {
            titles: [
                '订婚全流程分享｜准备清单+花费📋',
                '求婚/订婚攻略｜从策划到执行全记录',
                '订婚筹备清单｜这些东西提前准备好',
                '订婚记录｜流程+花费+经验分享💍',
            ],
            body: `订婚全记录，分享流程和准备事项。

【基本信息】
📅 订婚日期：xxx
📍 地点：xxx
👨‍👩‍👧 双方家庭：xx人

【准备清单】
✅ 戒指 — 品牌/款式/预算
✅ 订婚宴 — 餐厅/人数/菜单
✅ 服装 — 订婚服/伴手礼
✅ 摄影 — 跟拍/摄像
✅ 彩礼/嫁妆 — 双方商议

【花费参考】
戒指：xxx
宴席：xxx
其他：xxx

【经验分享】
· 提前跟双方父母沟通好流程
· 重要环节安排人拍照/录像
· 不用攀比，适合自己就好

{prompt}

婚礼筹备后续更新，关注不迷路～`,
        },
    },
    'couple-wedding': {
        excited: {
            titles: [
                '我们结婚啦👰🤵人生最幸福的一天！',
                '婚礼现场｜哭了不知道多少次😭💕',
                '从恋人到夫妻💍最美好的一天记录✨',
                '结婚快乐🎉这是我最好的决定！',
            ],
            body: `我们结婚了！！！👰🤵✨

这一天终于来了，从筹备到当天真的感慨万千😭

💒 婚礼信息
📅 日期：xxx
📍 地点：xxx
🎨 主题/风格：xxx
👥 来宾：约xxx人

💐 当天流程
上午：接亲 → 仪式
中午：婚宴
下午：外景拍摄
晚上：回门/休息

💛 最难忘的瞬间
✨ 爸爸把我的手交给他/她的那一刻
✨ 交换戒指时对视的眼神
✨ 朋友们的祝福视频看哭了
✨ 最后拥抱的时候什么都不用说

{prompt}

从今天起，我们是一家人了💛
感谢所有人的祝福，我们会一直幸福的！`,
        },
        calm: {
            titles: [
                '婚礼记录｜和你一起走进新的人生',
                '我们结婚了｜简单温馨的一天',
                '婚礼日记｜写给彼此的纪念',
                '结婚记录｜最平凡也最珍贵的承诺',
            ],
            body: `结婚了，用文字记录一下这一天。

筹备了很久，当天其实过得很快。
忙碌中有感动，紧张中有幸福。

印象最深的不是仪式多隆重，
而是那些细小的瞬间：
· 化妆时妈妈在旁边偷偷擦眼泪
· 他/她看到我出来时的表情
· 朋友们从各地赶来
· 敬酒时长辈们的叮嘱

一场婚礼，看到了很多爱。
不只是我们之间的，还有家人和朋友给的。

{prompt}

往后的日子，一起好好过。`,
        },
        practical: {
            titles: [
                '婚礼全流程记录｜筹备清单+花费明细📋',
                '结婚攻略｜从筹备到当天全记录',
                '婚礼花费公开｜xxx桌花了多少钱💰',
                '备婚清单｜这些经验少走弯路',
            ],
            body: `婚礼全流程记录，含筹备经验和花费。

【婚礼信息】
📅 日期：xxx
📍 场地：xxx
🎨 风格：xxx
👥 桌数：xxx

【花费明细】
场地+布置：xxx
婚纱+礼服：xxx
摄影摄像：xxx
婚庆团队：xxx
婚宴餐标：xxx/桌
喜糖/伴手礼：xxx
总计：约xxx万

【筹备时间线】
6个月前 — 定场地、定日期
3个月前 — 婚纱照、婚庆公司
1个月前 — 请帖、确认来宾
1周前 — 最终对接、彩排
当天 — 接亲→仪式→婚宴→外景

【避坑经验】
⚠️ 婚庆一定要看实际案例
⚠️ 跟妆试妆至少2次
⚠️ 预留备用方案（天气等）
⚠️ 伴郎伴娘提前沟通流程

{prompt}

备婚不容易，但结果是值得的。有问题评论区问～`,
        },
    },
    'couple-vlog': {
        excited: {
            titles: [
                '情侣Vlog｜记录我们在一起的第xxx天💕',
                '和对象的一天｜甜到齁的日常Vlog🥰',
                '周末约会Vlog｜和宝贝在一起怎么都开心✨',
                '情侣日常Vlog｜这也太甜了吧😭',
            ],
            body: `和宝贝的日常Vlog来啦💕

📍 今日行程
☀️ 上午 — 睡到自然醒，一起做早餐
🌤️ 下午 — 出门逛街/看展/探店
🌙 晚上 — 一起做饭，窝在家看电影

📸 今日份甜蜜碎片
✨ 他/她给我拍的照片也太好看了
✨ 路上偷牵手被我发现了
✨ 一起做饭手忙脚乱但很快乐
✨ 看电影看到一半就睡着了哈哈

{prompt}

想看更多我们的日常吗？
关注我，持续更新我俩的小日子💛`,
        },
        calm: {
            titles: [
                '情侣日常Vlog｜普通的一天',
                '和你一起的周末｜慢节奏生活记录',
                'Vlog｜两个人宅在家的一天',
                '日常Vlog｜不出门也很快乐的一天',
            ],
            body: `记录一下我俩普通的一天。

没有特别的行程，就是待在一起。

早上各自赖了会儿床，
中午随便做了点吃的，
下午他/她在打游戏我在看书，
晚上出去走了走，买了点水果回来。

听起来很无聊对吧？
但两个人在一起，做什么都是约会。

{prompt}

日常就这样，平淡但舒服。`,
        },
        practical: {
            titles: [
                '情侣Vlog拍摄分享｜用手机记录生活📱',
                '日常Vlog怎么拍｜情侣博主实操分享',
                '一部手机拍情侣Vlog｜设备+剪辑分享',
                '情侣Vlog记录｜一天的生活流水账📋',
            ],
            body: `分享一下我们拍日常Vlog的方式。

【设备】
📱 手机：xxx
🎤 收音：xxx（可选）
📷 稳定器：xxx（可选）

【拍摄习惯】
· 不刻意摆拍，随手记录就好
· 吃饭、做饭、逛街都可以拍
· 对方不经意的瞬间最好看
· 每天拍几个10-30秒的片段

【剪辑】
App：xxx
配乐：选温馨/轻快的BGM
字幕：关键对话加上就行
时长：控制在1-3分钟

{prompt}

不需要多专业，记录本身就是最好的内容。
有问题评论区交流～`,
        },
    },
};

// 标签模板
const TAG_MAP = {
    '原木奶油风': ['#原木奶油风', '#奶油风装修', '#原木色', '#装修灵感', '#家居好物'],
    '日式muji风': ['#日式装修', '#muji风', '#极简主义', '#装修灵感', '#无印良品风'],
    '法式轻奢': ['#法式轻奢', '#轻奢风装修', '#法式风格', '#装修灵感', '#精致生活'],
    '现代简约': ['#现代简约', '#简约风装修', '#极简家居', '#装修灵感', '#高级感'],
    '北欧风': ['#北欧风装修', '#北欧家居', '#清新风格', '#装修灵感', '#温馨小家'],
    '侘寂风': ['#侘寂风', '#wabisabi', '#质朴美学', '#装修灵感', '#高级感'],
    '甜蜜日常': ['#情侣日常', '#恋爱日记', '#甜蜜瞬间', '#在一起的日子', '#秀恩爱'],
    '搞笑沙雕': ['#搞笑情侣', '#沙雕日常', '#情侣搞笑', '#快乐源泉', '#日常沙雕'],
    '文艺清新': ['#文艺情侣', '#清新日常', '#浪漫记录', '#岁月静好', '#慢生活'],
    '真实记录': ['#真实恋爱', '#恋爱记录', '#情侣生活', '#同居日常', '#平凡的幸福'],
};

const TYPE_TAG_MAP = {
    'home-tour': ['#全屋装修', '#新家', '#装修日记'],
    'before-after': ['#装修前后对比', '#旧房改造', '#二手房装修'],
    'good-things': ['#家居好物', '#好物推荐', '#家居分享'],
    'experience': ['#装修经验', '#装修避坑', '#装修攻略'],
    'unboxing': ['#家具开箱', '#新家好物', '#开箱测评'],
    'moving': ['#乔迁之喜', '#搬新家', '#新家入住'],
    'couple-daily': ['#情侣日常', '#恋爱日记', '#甜蜜日常'],
    'couple-travel': ['#情侣旅行', '#旅行记录', '#约会日记'],
    'couple-engage': ['#订婚', '#求婚', '#我们订婚了'],
    'couple-wedding': ['#婚礼', '#我们结婚了', '#婚礼记录'],
    'couple-vlog': ['#情侣vlog', '#日常vlog', '#恋爱日常'],
};

// ===== 生成笔记 =====
const generateLocalBtn = $('#generateLocalBtn');
generateLocalBtn.addEventListener('click', generateNoteLocal);
generateBtn.addEventListener('click', generateNoteAI);

// --- AI 生成 ---
async function generateNoteAI() {
    const apiKey = localStorage.getItem(STORAGE_API_KEY) || '';
    if (!apiKey) {
        showToast('请先填写并保存 API Key');
        $('#apiKeyInput').focus();
        return;
    }

    state.currentNoteId = null;

    const isCouple = state.category === 'couple';
    const city = isCouple ? ($('#coupleCity').value || '') : ($('#city').value || '');
    const prompt = $('#promptInput').value || '';
    const noteType = state.noteType;
    const style = state.style;
    const titleStyle = state.titleStyle;
    const blogger = getSelectedBlogger();

    // 构建 system prompt（集成 humanizer-zh 去AI痕迹规则）
    let systemPrompt = `你是一个小红书爆款笔记写手。请根据用户提供的信息，生成一篇小红书笔记。

要求：
1. 输出格式严格为：第一行是标题，空一行后是正文，最后空一行是话题标签（#开头，空格分隔）
2. 标题要有吸引力，适合小红书平台，不超过25个字
3. 正文要有小红书风格：适当使用emoji、分段清晰、有互动引导
4. 话题标签5-8个

标题风格要求：${titleStyle === 'excited' ? '激动热情型，可以用感叹号和夸张表达' : titleStyle === 'calm' ? '平和温馨型，不夸张，娓娓道来' : '实用干货型，数据和清单为主'}

【重要：去除AI写作痕迹，写出真人感】
你必须严格遵守以下规则，让文案读起来像真人写的，而不是AI生成的：

1. 禁止使用AI高频词汇：不要用"此外""值得注意的是""至关重要""不断演变""充满活力""深入探讨""展示了""体现了""彰显了""凸显了""为……奠定基础""标志着"等词。
2. 打破公式化结构：不要用三段式排比（三个并列形容词或三个并列句子），改用两项或不规则数量。不要用"不仅……而且……""这不仅仅是……而是……"的否定式排比。
3. 句子节奏要有变化：长短句交替使用，不要每个句子都差不多长。段落结尾方式要多样，不要每段都以感叹或总结收尾。
4. 具体而非空泛：用具体细节代替模糊描述。不要写"专家认为""行业观察者指出"等模糊归因。不要写"丰富的""深刻的""独特的"等空洞形容词。
5. 说人话：像跟朋友聊天一样写，可以有口语化表达、不完整的句子、真实的情绪波动。允许适度跑题和碎碎念。
6. 不要谄媚读者：不要写"希望对你有帮助""好问题"等AI对话痕迹。
7. 避免过度使用破折号（——），用逗号或句号代替。
8. 减少连接性短语：删掉"为了实现这一目标""在这个时间点""由于……的事实"等填充短语。
9. 有个人观点和态度：不要只是中立陈述，要有自己的偏好、犹豫、吐槽。"说实话这个我犹豫了很久"比"经过综合考虑"更有人味。
10. 结尾不要写通用积极总结：不要"未来可期""令人期待"等空话，用具体的下一步或真实感受收尾。`;

    if (blogger && blogger.style) {
        systemPrompt += `\n\n重要：请模仿参考博主「${blogger.name}」的写作风格：${blogger.style}。尽量在文案结构、用词习惯、表达方式上贴近该博主。`;
        if (blogger.samples) {
            systemPrompt += `\n\n以下是该博主的代表作范文，请仔细学习其写作风格、句式、用词、emoji习惯、排版方式，然后用同样的风格来写新笔记：\n\n${blogger.samples}`;
        }
    }

    // 构建 user message
    let userMsg = `请为我写一篇小红书笔记。\n\n`;
    userMsg += `笔记类型：${TYPE_LABELS[noteType] || noteType}\n`;
    userMsg += `内容风格：${style}\n`;

    if (!isCouple) {
        const area = $('#area').value || '';
        const layout = $('#layout').value || '';
        const cost = $('#cost').value || '';
        if (area) userMsg += `面积：${area}\n`;
        if (city) userMsg += `城市：${city}\n`;
        if (layout) userMsg += `户型：${layout}\n`;
        if (cost) userMsg += `装修花费：${cost}\n`;
    } else {
        const days = $('#coupleDays').value || '';
        const nick = $('#coupleNick').value || '';
        const anniv = $('#coupleAnniv').value || '';
        if (days) userMsg += `在一起天数：${days}\n`;
        if (city) userMsg += `城市：${city}\n`;
        if (nick) userMsg += `称呼：${nick}\n`;
        if (anniv) userMsg += `纪念日：${anniv}\n`;
    }

    if (prompt) userMsg += `\n补充要求：${prompt}\n`;

    // 检查是否有图片，有的话描述一下
    if (state.images.length > 0) {
        userMsg += `\n我上传了${state.images.length}张图片，请根据图片数量安排内容结构（如逐图描述或分区展示）。\n`;
    }

    // 调 API
    generateBtn.classList.add('loading');
    generateBtn.innerHTML = '<span class="btn-icon">⏳</span> AI 生成中...';

    try {
        // 构造 user content（OpenAI 格式，支持图文混合）
        const userContent = [];

        for (const img of state.images) {
            let dataUrl = img.url;
            if (!dataUrl.startsWith('data:')) {
                dataUrl = await compressImage(img.url, 600, 0.6);
            }
            if (dataUrl) {
                userContent.push({
                    type: 'image_url',
                    image_url: { url: dataUrl }
                });
            }
        }

        userContent.push({ type: 'text', text: userMsg });

        const apiBase = (localStorage.getItem(STORAGE_API_BASE) || 'http://llmapi.bilibili.co').replace(/\/+$/, '');
        const model = localStorage.getItem('xhs_model') || 'qwen3.5-plus';
        const response = await fetch('/api/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Api-Base': apiBase,
                'X-Api-Key': apiKey,
            },
            body: JSON.stringify({
                model: model,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userContent.length === 1 ? userMsg : userContent },
                ],
            }),
        });

        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.error?.message || `API 错误 ${response.status}`);
        }

        const data = await response.json();
        const text = data.choices?.[0]?.message?.content || '';

        if (!text) throw new Error('AI 返回内容为空');

        // 解析：第一行标题，最后一行标签，中间正文
        const lines = text.trim().split('\n');
        const title = lines[0].replace(/^#+\s*/, '');

        let bodyLines = [];
        let tagLine = '';
        for (let i = lines.length - 1; i >= 1; i--) {
            if (lines[i].trim().startsWith('#') && lines[i].includes(' #')) {
                tagLine = lines[i].trim();
                bodyLines = lines.slice(1, i);
                break;
            }
        }
        if (!tagLine) {
            bodyLines = lines.slice(1);
        }

        // 去掉正文头尾空行
        while (bodyLines.length && !bodyLines[0].trim()) bodyLines.shift();
        while (bodyLines.length && !bodyLines[bodyLines.length - 1].trim()) bodyLines.pop();
        const body = bodyLines.join('\n');

        const tags = tagLine.match(/#[^\s#]+/g) || [];

        // 渲染预览
        previewTitle.textContent = title;
        previewBody.textContent = body;
        previewTags.innerHTML = tags.map(t => `<span class="xhs-tag">${t}</span>`).join('');

        const fullText = `${title}\n\n${body}\n\n${tags.join(' ')}`;
        textContent.textContent = fullText;
        textOutput.style.display = 'block';

        generateBtn.classList.remove('loading');
        generateBtn.innerHTML = '<span class="btn-icon">✨</span> AI 重新生成';
        showToast('AI 笔记生成成功！');

    } catch (err) {
        generateBtn.classList.remove('loading');
        generateBtn.innerHTML = '<span class="btn-icon">✨</span> AI 生成笔记';
        showToast(`生成失败：${err.message}`);
        console.error('AI Generate Error:', err);
    }
}

// --- 模板生成（本地，不调AI） ---
function generateNoteLocal() {
    state.currentNoteId = null;
    const area = $('#area').value || '90平';
    const city = state.category === 'couple' ? ($('#coupleCity').value || '上海') : ($('#city').value || '杭州');
    const layout = $('#layout').value || '三室两厅';
    const cost = $('#cost').value || 'xx万';
    const prompt = $('#promptInput').value || '';
    const noteType = state.noteType;
    const style = state.style;
    const titleStyle = state.titleStyle;

    // 获取对应模板
    const typeTemplates = NOTE_TEMPLATES[noteType];
    if (!typeTemplates) { showToast('该类型暂无本地模板'); return; }

    const styleTemplate = typeTemplates[titleStyle];
    if (!styleTemplate) return;

    // 随机选一个标题
    const titleIdx = Math.floor(Math.random() * styleTemplate.titles.length);
    let title = styleTemplate.titles[titleIdx];
    let body = styleTemplate.body;

    // 替换变量
    const vars = { area, city, layout, cost, style, prompt };
    Object.entries(vars).forEach(([key, val]) => {
        const regex = new RegExp(`\\{${key}\\}`, 'g');
        title = title.replace(regex, val);
        body = body.replace(regex, val);
    });

    // 处理 prompt 为空时的换行
    if (!prompt) {
        body = body.replace(/\n\n\n/g, '\n\n');
    }

    // 应用参考博主风格
    const blogger = getSelectedBlogger();
    if (blogger && blogger.style) {
        body += `\n\n💡 参考风格：${blogger.name}（${blogger.style}）`;
    }

    // 生成标签
    const styleTags = TAG_MAP[style] || TAG_MAP['原木奶油风'] || [];
    const typeTags = TYPE_TAG_MAP[noteType] || [];
    const isCouple = noteType.startsWith('couple-');
    const cityTag = city ? [isCouple ? `#${city}` : `#${city}装修`] : [];
    const allTags = [...new Set([...typeTags, ...styleTags, ...cityTag])];

    // 渲染预览
    previewTitle.textContent = title;
    previewBody.innerHTML = '';
    previewBody.textContent = body;

    previewTags.innerHTML = allTags.map(tag =>
        `<span class="xhs-tag">${tag}</span>`
    ).join('');

    // 纯文本输出
    const fullText = `${title}\n\n${body}\n\n${allTags.join(' ')}`;
    textContent.textContent = fullText;
    textOutput.style.display = 'block';

    // 动画效果
    generateLocalBtn.classList.add('loading');
    generateLocalBtn.innerHTML = '<span class="btn-icon">⏳</span> 生成中...';

    setTimeout(() => {
        generateLocalBtn.classList.remove('loading');
        generateLocalBtn.innerHTML = '<span class="btn-icon">📝</span> 模板生成（不调AI）';
        showToast('笔记生成成功！');
    }, 400);
}

// ===== 复制文案 =====
copyBtn.addEventListener('click', () => {
    const text = textContent.textContent;
    if (!text) {
        showToast('还没有生成内容');
        return;
    }

    navigator.clipboard.writeText(text).then(() => {
        showToast('文案已复制到剪贴板！');
    }).catch(() => {
        // fallback
        const range = document.createRange();
        range.selectNodeContents(textContent);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand('copy');
        sel.removeAllRanges();
        showToast('文案已复制！');
    });
});

// ===== 重置 =====
resetBtn.addEventListener('click', () => {
    // 清空图片
    state.images.forEach(img => URL.revokeObjectURL(img.url));
    state.images = [];
    state.currentNoteId = null;
    renderImageGrid();
    renderCarousel();

    // 重置预览
    previewTitle.textContent = '笔记标题将在这里显示';
    previewBody.innerHTML = '<p class="placeholder-text">点击「生成笔记」按钮，AI将为你生成完整的小红书笔记内容...</p>';
    previewTags.innerHTML = '';
    textOutput.style.display = 'none';
    textContent.textContent = '';

    // 重置按钮
    generateBtn.innerHTML = '<span class="btn-icon">✨</span> 生成笔记';

    showToast('已重置');
});

// ===== Toast =====
function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2000);
}

// ===== 纯文本编辑同步预览 =====
textContent.addEventListener('input', () => {
    const raw = textContent.innerText;
    const lines = raw.split('\n');

    // 第一行作为标题
    const title = lines[0] || '';
    // 跳过标题后的空行，取正文（到标签之前）
    let bodyLines = [];
    let tagLines = [];
    let inTags = false;

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.startsWith('#') && !inTags) {
            inTags = true;
        }
        if (inTags) {
            tagLines.push(line);
        } else {
            bodyLines.push(lines[i]);
        }
    }

    // 去掉正文开头的空行
    while (bodyLines.length && bodyLines[0].trim() === '') {
        bodyLines.shift();
    }

    const body = bodyLines.join('\n');
    const tagText = tagLines.join(' ');
    const tags = tagText.match(/#[^\s#]+/g) || [];

    previewTitle.textContent = title;
    previewBody.textContent = body;
    previewTags.innerHTML = tags.map(t => `<span class="xhs-tag">${t}</span>`).join('');
});

// ===== 初始化 =====
loadHouseInfo();
loadCoupleInfo();
loadApiKey();
renderBloggers();
updateFabCount();
renderImageGrid();
renderCarousel();
