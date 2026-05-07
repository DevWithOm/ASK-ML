const chatContainer = document.getElementById('chat-container');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const apiKeyInput = document.getElementById('api-key');
const typingTemplate = document.getElementById('typing-template').innerHTML;

const settingsBtn = document.getElementById('settings-btn');
const settingsModal = document.getElementById('settings-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const saveSettingsBtn = document.getElementById('save-settings-btn');

const SYSTEM_PROMPT = "You are AskML, an AI & Machine Learning tutor for first-year engineering students. Answer questions about ML concepts like supervised learning, neural networks, NLP, computer vision, etc. Keep answers short, clear, and beginner-friendly.";
const MODEL = "llama-3.3-70b-versatile";
const API_URL = "https://api.groq.com/openai/v1/chat/completions";

let conversationHistory = [
    { role: "system", content: SYSTEM_PROMPT }
];

// User Avatar SVG
const getUserAvatar = () => `
    <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
    </svg>
`;

// Bot Avatar SVG
const getBotAvatar = () => `
    <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a3 3 0 0 1 3 3v2h2a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-2v2a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-2H4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h2V10a3 3 0 0 1 3-3h1V5.73A2 2 0 1 1 12 2zm3 11a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0v-2a1 1 0 0 0-1-1zm-6 0a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0v-2a1 1 0 0 0-1-1z"/>
    </svg>
`;

function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}

function formatMessage(text) {
    let safeText = escapeHTML(text);
    
    // Bold text (**text**)
    safeText = safeText.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    
    // Code blocks (```code```)
    safeText = safeText.replace(/```([\s\S]*?)```/g, '<pre style="background:#e8e4db;padding:12px;border-radius:8px;overflow-x:auto;margin:10px 0;border:1px solid #d8d4cd;color:#333;"><code>$1</code></pre>');
    
    // Inline code (`code`)
    safeText = safeText.replace(/`([^`]+)`/g, '<code style="background:#e8e4db;padding:3px 6px;border-radius:4px;color:#d97706;font-family:monospace;border:1px solid #d8d4cd;">$1</code>');
    
    // Line breaks
    safeText = safeText.replace(/\n/g, '<br>');
    
    return safeText;
}

function appendMessage(role, content) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;
    
    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'avatar';
    avatarDiv.innerHTML = role === 'user' ? getUserAvatar() : getBotAvatar();

    const bubbleDiv = document.createElement('div');
    bubbleDiv.className = 'bubble';
    bubbleDiv.innerHTML = formatMessage(content);

    messageDiv.appendChild(avatarDiv);
    messageDiv.appendChild(bubbleDiv);
    
    chatContainer.appendChild(messageDiv);
    scrollToBottom();
}

function showTypingIndicator() {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = typingTemplate;
    const typingNode = tempDiv.firstElementChild;
    chatContainer.appendChild(typingNode);
    scrollToBottom();
    return typingNode;
}

function scrollToBottom() {
    chatContainer.scrollTo({
        top: chatContainer.scrollHeight,
        behavior: 'smooth'
    });
}

async function sendMessage() {
    const text = messageInput.value.trim();
    const apiKey = apiKeyInput.value.trim();

    if (!text) return;
    
    if (!apiKey) {
        settingsModal.classList.add('active');
        apiKeyInput.focus();
        return;
    }

    // UI updates
    messageInput.value = '';
    messageInput.disabled = true;
    sendBtn.disabled = true;
    
    appendMessage('user', text);
    conversationHistory.push({ role: "user", content: text });

    const typingNode = showTypingIndicator();

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: MODEL,
                messages: conversationHistory,
                temperature: 0.7,
                max_tokens: 1024
            })
        });

        typingNode.remove();

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error?.message || `HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        const botReply = data.choices[0].message.content;

        appendMessage('bot', botReply);
        conversationHistory.push({ role: "assistant", content: botReply });

    } catch (error) {
        typingNode.remove();
        console.error("API Error:", error);
        
        let errorMessage = "Sorry, I encountered an error. Please check your network connection and try again.";
        if (error.message.includes("401") || error.message.toLowerCase().includes("invalid api key")) {
            errorMessage = "Invalid API Key. Please verify your Groq API key.";
        } else if (error.message) {
            errorMessage = escapeHTML(error.message);
        }
        
        appendMessage('bot', `⚠️ Error: ${errorMessage}`);
        // Remove the user message from history so they can try again
        conversationHistory.pop();
    } finally {
        messageInput.disabled = false;
        sendBtn.disabled = false;
        messageInput.focus();
    }
}

// Event Listeners
sendBtn.addEventListener('click', sendMessage);

messageInput.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        e.preventDefault();
        sendMessage();
    }
});

// Modal Event Listeners
settingsBtn.addEventListener('click', () => {
    settingsModal.classList.add('active');
    apiKeyInput.focus();
});

closeModalBtn.addEventListener('click', () => {
    settingsModal.classList.remove('active');
});

saveSettingsBtn.addEventListener('click', () => {
    if (apiKeyInput.value.trim()) {
        localStorage.setItem('askml_groq_api_key', apiKeyInput.value.trim());
    } else {
        localStorage.removeItem('askml_groq_api_key');
    }
    settingsModal.classList.remove('active');
    messageInput.focus();
});

// Close modal when clicking outside
settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) {
        settingsModal.classList.remove('active');
    }
});

// Load API key from localStorage on startup
window.addEventListener('load', function() {
    const savedKey = localStorage.getItem('askml_groq_api_key');
    if (savedKey) {
        apiKeyInput.value = savedKey;
    }
    messageInput.focus();
});
