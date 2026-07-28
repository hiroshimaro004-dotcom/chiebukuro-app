document.addEventListener('DOMContentLoaded', () => {
    let allQuestions = [];
    let currentCategory = 'all';
    let currentSort = 'newest';

    // DOM Elements
    const questionsContainer = document.getElementById('questionsContainer');
    const openQuestionModalBtn = document.getElementById('openQuestionModalBtn');
    const closeQuestionModalBtn = document.getElementById('closeQuestionModalBtn');
    const cancelQuestionBtn = document.getElementById('cancelQuestionBtn');
    const questionModal = document.getElementById('questionModal');
    const questionForm = document.getElementById('questionForm');
    const searchInput = document.getElementById('searchInput');
    const categoryItems = document.querySelectorAll('.category-item');
    const sortTabs = document.querySelectorAll('.tab-btn');
    const toast = document.getElementById('toast');
    const countAll = document.getElementById('countAll');

    // Fetch Questions
    async function fetchQuestions() {
        try {
            const res = await fetch('/api/questions');
            allQuestions = await res.json();
            updateCounts();
            renderQuestions();
        } catch (err) {
            console.error('Failed to load questions:', err);
        }
    }

    function updateCounts() {
        if (countAll) countAll.textContent = allQuestions.length;
    }

    // Render Feed
    function renderQuestions() {
        let filtered = [...allQuestions];

        // Filter by Category
        if (currentCategory !== 'all') {
            filtered = filtered.filter(q => q.category === currentCategory);
        }

        // Filter by Search Query
        const query = searchInput.value.trim().toLowerCase();
        if (query) {
            filtered = filtered.filter(q => 
                q.title.toLowerCase().includes(query) ||
                q.content.toLowerCase().includes(query) ||
                q.author.toLowerCase().includes(query)
            );
        }

        // Sort
        if (currentSort === 'likes') {
            filtered.sort((a, b) => b.likes - a.likes);
        } else {
            filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        }

        if (filtered.length === 0) {
            questionsContainer.innerHTML = `
                <div class="card" style="text-align: center; padding: 40px; color: #64748b;">
                    <i class="fa-solid fa-folder-open" style="font-size: 3rem; margin-bottom: 12px; color: #cbd5e1;"></i>
                    <p>該当する質問が見つかりませんでした。</p>
                </div>
            `;
            return;
        }

        questionsContainer.innerHTML = filtered.map(q => `
            <div class="q-card" id="card-${q.id}">
                <div class="q-meta">
                    <span class="q-cat-tag">${escapeHtml(q.category)}</span>
                    <span><i class="fa-regular fa-user"></i> ${escapeHtml(q.author)}</span>
                    <span><i class="fa-regular fa-clock"></i> ${q.created_at}</span>
                </div>
                <h3 class="q-title">${escapeHtml(q.title)}</h3>
                <div class="q-content">${escapeHtml(q.content)}</div>
                
                <div class="q-actions">
                    <button class="action-btn" onclick="likeQuestion('${q.id}')">
                        <i class="fa-regular fa-thumbs-up"></i> 役立った (${q.likes})
                    </button>
                    <button class="action-btn" onclick="toggleAnswers('${q.id}')">
                        <i class="fa-regular fa-comment-dots"></i> 回答 (${q.answers ? q.answers.length : 0})
                    </button>
                </div>

                <div class="answers-wrapper" id="answers-${q.id}" style="display: none;">
                    <div class="answers-title">
                        <i class="fa-solid fa-comments"></i> 回答一覧 (${q.answers ? q.answers.length : 0}件)
                    </div>

                    <div id="ans-list-${q.id}">
                        ${(q.answers || []).map(a => `
                            <div class="ans-card">
                                <div class="ans-meta">
                                    <span><strong>${escapeHtml(a.author)}</strong></span>
                                    <span>${a.created_at}</span>
                                </div>
                                <div class="ans-content">${escapeHtml(a.content)}</div>
                                <button class="action-btn" style="font-size:0.78rem;" onclick="likeAnswer('${a.id}')">
                                    <i class="fa-regular fa-heart"></i> いいね (${a.likes})
                                </button>
                            </div>
                        `).join('')}
                    </div>

                    <form class="ans-form" onsubmit="submitAnswer(event, '${q.id}')">
                        <input type="text" id="ans-name-${q.id}" placeholder="名前" style="width: 110px;" value="回答者さん">
                        <input type="text" id="ans-input-${q.id}" placeholder="回答を入力してください..." required>
                        <button type="submit" class="btn btn-primary" style="padding: 6px 16px; font-size: 0.85rem;">
                            回答
                        </button>
                    </form>
                </div>
            </div>
        `).join('');
    }

    // Like Question
    window.likeQuestion = async function(qId) {
        try {
            const res = await fetch(`/api/questions/${qId}/like`, { method: 'POST' });
            if (res.ok) {
                const data = await res.json();
                showToast('「役立った」を送りました！');
                fetchQuestions();
            }
        } catch (err) {
            console.error(err);
        }
    };

    // Like Answer
    window.likeAnswer = async function(aId) {
        try {
            const res = await fetch(`/api/answers/${aId}/like`, { method: 'POST' });
            if (res.ok) {
                showToast('回答に「いいね」しました！');
                fetchQuestions();
            }
        } catch (err) {
            console.error(err);
        }
    };

    // Toggle Answers View
    window.toggleAnswers = function(qId) {
        const el = document.getElementById(`answers-${qId}`);
        if (el) {
            el.style.display = el.style.display === 'none' ? 'block' : 'none';
        }
    };

    // Submit Answer
    window.submitAnswer = async function(e, qId) {
        e.preventDefault();
        const authorInput = document.getElementById(`ans-name-${qId}`);
        const contentInput = document.getElementById(`ans-input-${qId}`);
        
        const formData = new FormData();
        formData.append('author', authorInput.value);
        formData.append('content', contentInput.value);

        try {
            const res = await fetch(`/api/questions/${qId}/answers`, {
                method: 'POST',
                body: formData
            });

            if (res.ok) {
                contentInput.value = '';
                showToast('回答を投稿しました！');
                fetchQuestions();
            }
        } catch (err) {
            console.error(err);
        }
    };

    // Modal Control
    openQuestionModalBtn.addEventListener('click', () => questionModal.classList.add('open'));
    closeQuestionModalBtn.addEventListener('click', () => questionModal.classList.remove('open'));
    cancelQuestionBtn.addEventListener('click', () => questionModal.classList.remove('open'));

    // Submit Question Form
    questionForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData();
        formData.append('author', document.getElementById('qAuthor').value);
        formData.append('category', document.getElementById('qCategory').value);
        formData.append('title', document.getElementById('qTitle').value);
        formData.append('content', document.getElementById('qContent').value);

        try {
            const res = await fetch('/api/questions', {
                method: 'POST',
                body: formData
            });

            if (res.ok) {
                questionModal.classList.remove('open');
                questionForm.reset();
                showToast('質問を投稿しました！');
                fetchQuestions();
            }
        } catch (err) {
            console.error(err);
        }
    });

    // Search Input Event
    searchInput.addEventListener('input', renderQuestions);

    // Category Filter Event
    categoryItems.forEach(item => {
        item.addEventListener('click', () => {
            categoryItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            currentCategory = item.dataset.category;
            renderQuestions();
        });
    });

    // Sort Event
    sortTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            sortTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            currentSort = tab.dataset.sort;
            renderQuestions();
        });
    });

    // Helper: Toast
    function showToast(msg) {
        toast.textContent = msg;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3000);
    }

    // Helper: Escape HTML
    function escapeHtml(str) {
        if (!str) return '';
        return str.replace(/[&<>"']/g, function(m) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#039;'
            }[m];
        });
    }

    // Initial Load
    fetchQuestions();
});
