'use client';

import React, { useState } from 'react';
import MissionControl from './MissionControl';

export interface Email {
    id: string;
    from: string;
    subject: string;
    content: string;
    attachment?: string;
    action?: { label: string; id: string };
    date: string;
    read: boolean;
}

interface MailClientProps {
    emails: Email[];
    onMarkRead: (id: string) => void;
    onOpenAttachment?: (attachmentName: string) => void;
    onAction?: (actionId: string) => void;
}

export default function MailClient({ emails, onMarkRead, onOpenAttachment, onAction }: MailClientProps) {
    const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
    const [openedAttachmentName, setOpenedAttachmentName] = useState<string | null>(null);

    const selectedEmail = emails.find((e) => e.id === selectedEmailId);

    const handleEmailClick = (id: string) => {
        const email = emails.find((e) => e.id === id);
        if (email && !email.read) {
            onMarkRead(id);
        }
        setOpenedAttachmentName(null);
        setSelectedEmailId(id);
    };

    const handleBack = () => {
        if (openedAttachmentName) {
            setOpenedAttachmentName(null);
            return;
        }
        setSelectedEmailId(null);
    };

    const handleOpenAttachment = (attachmentName: string) => {
        setOpenedAttachmentName(attachmentName);
        onOpenAttachment?.(attachmentName);
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Toolbar */}
            <div style={{ borderBottom: '1px solid #808080', paddingBottom: '8px', marginBottom: '8px' }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                        className="border-raised"
                        style={{ padding: '2px 8px', minWidth: '60px' }}
                        onClick={handleBack}
                        disabled={!selectedEmailId && !openedAttachmentName}
                    >
                        {openedAttachmentName ? 'Close File' : selectedEmailId ? 'Back' : 'Compose'}
                    </button>
                    <button className="border-raised" style={{ padding: '2px 8px', minWidth: '60px' }}>Reply</button>
                    <button className="border-raised" style={{ padding: '2px 8px', minWidth: '60px' }}>Delete</button>
                </div>
            </div>

            {/* Content Area */}
            <div style={{ flex: 1, background: '#fff', border: '1px solid #808080', display: 'flex', flexDirection: 'column' }}>
                {selectedEmailId && selectedEmail ? (
                    // Email Detail View
                    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                        <div style={{ padding: '8px', background: '#ccc', borderBottom: '1px solid #808080' }}>
                            <div style={{ marginBottom: '4px' }}><b>From:</b> {selectedEmail.from}</div>
                            <div style={{ marginBottom: '4px' }}><b>Date:</b> {selectedEmail.date}</div>
                            <div><b>Subject:</b> {selectedEmail.subject}</div>
                        </div>
                        {openedAttachmentName === 'Mission_Brief.msn' ? (
                            <div style={{ flex: 1, minHeight: 0 }}>
                                <MissionControl />
                            </div>
                        ) : (
                            <div style={{ padding: '16px', flex: 1, overflowY: 'auto', whiteSpace: 'pre-wrap', fontFamily: 'Courier New, monospace' }}>
                                {selectedEmail.content}
                            </div>
                        )}

                        {/* Attachments & Actions */}
                        {(selectedEmail.attachment || selectedEmail.action) && !openedAttachmentName && (
                            <div style={{ padding: '8px', borderTop: '1px solid #808080', background: '#f0f0f0', display: 'flex', gap: '16px' }}>
                                {selectedEmail.attachment && (
                                    <>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <span>📎</span>
                                            <span>{selectedEmail.attachment}</span>
                                        </div>
                                        <button
                                            className="border-raised"
                                            style={{ padding: '2px 8px' }}
                                            onClick={() => handleOpenAttachment(selectedEmail.attachment!)}
                                        >
                                            Open Attachment
                                        </button>
                                    </>
                                )}
                                {selectedEmail.action && (
                                    <button
                                        className="border-raised"
                                        style={{ padding: '2px 8px', fontWeight: 'bold' }}
                                        onClick={() => onAction?.(selectedEmail.action!.id)}
                                    >
                                        {selectedEmail.action.label}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                ) : (
                    // Inbox View
                    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                        <div style={{ display: 'flex', background: '#ccc', borderBottom: '1px solid #808080', padding: '2px' }}>
                            <div style={{ flex: 1, paddingLeft: '4px', borderRight: '1px solid #808080' }}>From</div>
                            <div style={{ flex: 2, paddingLeft: '4px', borderRight: '1px solid #808080' }}>Subject</div>
                            <div style={{ width: '80px', paddingLeft: '4px' }}>Date</div>
                        </div>
                        <div style={{ flex: 1, overflowY: 'auto', background: '#fff' }}>
                            {emails.map((email) => (
                                <div
                                    key={email.id}
                                    onClick={() => handleEmailClick(email.id)}
                                    style={{
                                        display: 'flex',
                                        cursor: 'pointer',
                                        padding: '2px',
                                        background: email.read ? '#fff' : '#ffffe0', // Highlight unread
                                        fontWeight: email.read ? 'normal' : 'bold',
                                    }}
                                    className="email-row"
                                >
                                    <div style={{ flex: 1, paddingLeft: '4px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                                        {email.read ? '✉️ ' : '📧 '} {email.from}
                                    </div>
                                    <div style={{ flex: 2, paddingLeft: '4px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                                        {email.subject}
                                    </div>
                                    <div style={{ width: '80px', paddingLeft: '4px' }}>{email.date}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Status Bar */}
            <div style={{ marginTop: '4px', padding: '2px', border: '1px solid #808080', background: '#c0c0c0' }}>
                {openedAttachmentName
                    ? `Viewing Attachment: ${openedAttachmentName}`
                    : selectedEmailId
                        ? 'Reading Message'
                        : `${emails.filter(e => !e.read).length} Unread Message(s)`}
            </div>
        </div>
    );
}
