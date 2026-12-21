import React, { useState } from "react";
import { colyseusManager } from "../../network/colyseusClient";
import { useNetworkStore } from "../../store/useNetworkStore";

const MESSAGES = ["안녕하세요", "새해 복 많이 받으세요", "반가워요", "잘가요", "잘자요"];

export const QuickChat: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const isConnected = useNetworkStore((state) => state.isConnected);
  const setLocalChatMessage = useNetworkStore((state) => state.setLocalChatMessage);

  return (
    <div className="quick-chat">
      <button
        type="button"
        className="quick-chat-trigger"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        title={isConnected ? "대화 문구 선택" : "서버 연결 시 대화가 다른 플레이어에게 전달됩니다"}
        onClick={() => setIsOpen((open) => !open)}
      >
        대화하기
      </button>
      {isOpen && (
        <div className="quick-chat-menu" role="menu" aria-label="대화 문구">
          {MESSAGES.map((message) => (
            <button
              type="button"
              role="menuitem"
              key={message}
              onClick={() => {
                setLocalChatMessage(message);
                if (isConnected) colyseusManager.sendQuickChat(message);
                setIsOpen(false);
              }}
            >
              {message}
            </button>
          ))}
          {!isConnected && <span className="quick-chat-status">서버 연결 시 다른 플레이어에게 전달됩니다</span>}
        </div>
      )}
    </div>
  );
};
