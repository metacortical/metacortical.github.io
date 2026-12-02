<script>
    import { Mail, Send } from 'lucide-svelte';

    const ACCESS_KEY = 'e7c5bddc-e30e-4f5c-9238-f925465f841b';
    const API_URL = 'https://api.web3forms.com/submit';
    const MAX_MESSAGE_LENGTH = 2000;

    let name = $state('');
    let email = $state('');
    let subject = $state('');
    let message = $state('');
    let botcheck = $state(false);

    let submitting = $state(false);
    let status = $state('idle');
    let statusMessage = $state('');

    let characterCount = $derived(message.length);

    function clearForm() {
        name = '';
        email = '';
        subject = '';
        message = '';
        botcheck = false;
    }

    async function sendMessage(event) {
        event.preventDefault();

        if (submitting) return;

        status = 'idle';
        statusMessage = '';

        if (!message.trim()) {
            status = 'error';
            statusMessage = 'Please enter a message.';
            return;
        }

        if (message.length > MAX_MESSAGE_LENGTH) {
            status = 'error';
            statusMessage = 'Your message is too long.';
            return;
        }

        if (ACCESS_KEY === 'YOUR_WEB3FORMS_ACCESS_KEY') {
            status = 'error';
            statusMessage = 'Message Center is not configured.';
            return;
        }

        if (botcheck) {
            status = 'error';
            statusMessage = 'Submission rejected.';
            return;
        }

        submitting = true;

        const payload = {
            access_key: ACCESS_KEY,
            from_name: 'Software Delivery Factory',
            subject: subject.trim() || 'New portfolio message',
            name: name.trim() || 'Anonymous visitor',
            message: message.trim(),
            botcheck: botcheck
        };

        if (email.trim()) {
            payload.email = email.trim();
        }

        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(20000)
            });

            const result = await response.json();

            if (response.ok && result.success === true) {
                clearForm();

                status = 'success';
                statusMessage =
                    'Thank you. Your message has been submitted successfully.';
            } else {
                status = 'error';

                if (response.status === 429) {
                    statusMessage =
                        'Too many submissions. Please try again later.';
                } else {
                    statusMessage =
                        'Your message could not be submitted. Please try again later.';
                }
            }
        } catch {
            status = 'error';
            statusMessage =
                'Submission could not be confirmed. Check your internet connection before trying again.';
        } finally {
            submitting = false;
        }
    }
</script>

<div class="message-center">

    <header class="message-header">
        <div class="header-icon">
            <Mail size={28} aria-hidden="true" />
        </div>

        <div>
            <p class="company-name">
                SOFTWARE DELIVERY FACTORY
            </p>

            <h2>Leave us a message.</h2>
        </div>
    </header>

    <p class="introduction">
        Have a question, suggestion or project in mind?
        We'd like to hear from you.
    </p>

    <form onsubmit={sendMessage}>

        <fieldset disabled={submitting}>

            <div class="form-field">
                <label for="mc-name">
                    Name
                    <span class="optional">(optional)</span>
                </label>

                <input
                    id="mc-name"
                    name="name"
                    type="text"
                    bind:value={name}
                    placeholder="Your name"
                    autocomplete="name"
                    maxlength="100"
                />
            </div>

            <div class="form-field">
                <label for="mc-email">
                    Email
                    <span class="optional">(optional)</span>
                </label>

                <input
                    id="mc-email"
                    name="email"
                    type="email"
                    bind:value={email}
                    placeholder="Your email address"
                    autocomplete="email"
                    maxlength="254"
                />
            </div>

            <div class="form-field">
                <label for="mc-subject">
                    Subject
                    <span class="optional">(optional)</span>
                </label>

                <input
                    id="mc-subject"
                    name="subject"
                    type="text"
                    bind:value={subject}
                    placeholder="Message subject"
                    maxlength="150"
                />
            </div>

            <div class="form-field">
                <label for="mc-message">
                    Message
                    <span class="required">*</span>
                </label>

                <textarea
                    id="mc-message"
                    name="message"
                    bind:value={message}
                    placeholder="Write your message here..."
                    maxlength={MAX_MESSAGE_LENGTH}
                    rows="5"
                    required
                ></textarea>

                <div class="character-count">
                    {characterCount} / {MAX_MESSAGE_LENGTH}
                </div>
            </div>

            <!-- Basic spam protection -->
            <input
                type="checkbox"
                name="botcheck"
                bind:checked={botcheck}
                hidden
                tabindex="-1"
                autocomplete="off"
            />

            <button
                type="submit"
                class="send-button"
                disabled={submitting || !message.trim()}
            >
                {#if submitting}
                    <span
                        class="spinner"
                        aria-hidden="true"
                    ></span>

                    Sending...
                {:else}
                    <Send size={17} aria-hidden="true" />

                    Send Message
                {/if}
            </button>

        </fieldset>

    </form>

    {#if status !== 'idle'}
        <div
            class="submission-status"
            class:success={status === 'success'}
            class:error={status === 'error'}
            role="status"
            aria-live="polite"
        >
            {statusMessage}
        </div>
    {/if}

    <footer class="privacy-notice">
        <p>
            Providing your email address allows us to
            respond to your message.
        </p>

        <p>
            Messages are processed through Web3Forms.
            Please do not include sensitive information.
        </p>

        <a
            href="https://web3forms.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
        >
            Web3Forms Privacy Policy
        </a>
    </footer>

</div>

<style>
    .message-center {
        padding: 20px;
        color: var(--desktop-text);
        font-size: 14px;
        min-width: 0;
    }

    .message-header {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .header-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 48px;
        height: 48px;
        flex-shrink: 0;
        border-radius: 10px;
        background: #2563eb;
        color: white;
    }

    .company-name {
        margin: 0;
        font-size: 10px;
        font-weight: 600;
        letter-spacing: 0.12em;
        color: var(--desktop-accent);
    }

    h2 {
        margin: 3px 0 0;
        font-size: 20px;
        font-weight: 700;
        line-height: 1.3;
    }

    .introduction {
        margin: 14px 0 18px;
        font-size: 13px;
        line-height: 1.6;
        opacity: 0.85;
    }

    form,
    fieldset {
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-width: 0;
        margin: 0;
        padding: 0;
        border: none;
    }

    .form-field {
        display: flex;
        flex-direction: column;
        gap: 5px;
    }

    label {
        font-size: 12px;
        font-weight: 600;
    }

    .optional {
        font-weight: 400;
        opacity: 0.65;
    }

    .required {
        color: var(--desktop-accent);
    }

    input:not([type='checkbox']),
    textarea {
        box-sizing: border-box;
        width: 100%;
        min-width: 0;
        padding: 9px 10px;
        border: 1px solid var(--desktop-border);
        border-radius: 6px;
        background: var(--desktop-background);
        color: var(--desktop-text);
        font-family: inherit;
        font-size: 16px;
        outline: none;
    }

    input:focus,
    textarea:focus {
        border-color: var(--desktop-accent);
        box-shadow: 0 0 0 1px var(--desktop-accent);
    }

    input::placeholder,
    textarea::placeholder {
        color: var(--desktop-text);
        opacity: 0.5;
    }

    textarea {
        min-height: 100px;
        resize: vertical;
        line-height: 1.5;
    }

    .character-count {
        text-align: right;
        font-size: 11px;
        opacity: 0.65;
    }

    .send-button {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 42px;
        padding: 10px;
        border: none;
        border-radius: 6px;
        background: #2563eb;
        color: white;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        touch-action: manipulation;
    }

    .send-button:hover:not(:disabled) {
        background: #1d4ed8;
    }

    .send-button:focus-visible {
        outline: 2px solid var(--desktop-accent);
        outline-offset: 3px;
    }

    .send-button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .submission-status {
        margin-top: 14px;
        padding: 10px 12px;
        border: 1px solid;
        border-radius: 6px;
        font-size: 13px;
        line-height: 1.5;
    }

    .success {
        background: #dcfce7;
        color: #166534;
        border-color: #86efac;
    }

    .error {
        background: #fee2e2;
        color: #991b1b;
        border-color: #fca5a5;
    }

    .privacy-notice {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 18px;
        padding-top: 12px;
        border-top: 1px solid var(--desktop-border);
        font-size: 11px;
        line-height: 1.5;
        opacity: 0.85;
    }

    .privacy-notice p {
        margin: 0;
    }

    .privacy-notice a {
        color: var(--desktop-accent);
        text-decoration: underline;
    }

    .spinner {
        width: 16px;
        height: 16px;
        border: 2px solid #ffffff55;
        border-top-color: white;
        border-radius: 50%;
        animation: spin 0.7s linear infinite;
    }

    @keyframes spin {
        to {
            transform: rotate(360deg);
        }
    }

    @media (max-width: 480px) {
        .message-center {
            padding: 14px;
        }

        h2 {
            font-size: 18px;
        }
    }
</style>