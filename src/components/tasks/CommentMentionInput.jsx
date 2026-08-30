import React, { useState, useRef, useImperativeHandle } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Send, AtSign } from "lucide-react";

const CommentMentionInput = React.forwardRef(function CommentMentionInput({ 
  users = [], 
  onSubmit, 
  disabled = false,
  placeholder = "أضف تعليقاً... استخدم @ للإشارة إلى مستخدم"
}, ref) {
  const [value, setValue] = useState(""); // Display value (clean text)
  const [mentionedUsers, setMentionedUsers] = useState([]); // Store mentioned users separately
  const [showMentions, setShowMentions] = useState(false);
  const [mentionSearch, setMentionSearch] = useState("");
  const [mentionStartIndex, setMentionStartIndex] = useState(-1);
  const textareaRef = useRef(null);

  // Expose getMentionedUserIds to parent component
  React.useImperativeHandle(ref, () => ({
    getMentionedUserIds: () => mentionedUsers.map(m => m.id),
  }));

  const filteredUsers = users.filter(user => {
    const searchLower = mentionSearch.toLowerCase();
    // Exclude already mentioned users
    const alreadyMentioned = mentionedUsers.some(m => m.id === user.id);
    return !alreadyMentioned && (
      user.display_name?.toLowerCase().includes(searchLower) ||
      user.email?.toLowerCase().includes(searchLower)
    );
  });

  const handleChange = (e) => {
    const newValue = e.target.value;
    const cursor = e.target.selectionStart;
    setValue(newValue);

    // Check for @ mention
    const textBeforeCursor = newValue.substring(0, cursor);
    const atIndex = textBeforeCursor.lastIndexOf("@");
    
    if (atIndex !== -1) {
      const textAfterAt = textBeforeCursor.substring(atIndex + 1);
      // Check if there's no space between @ and cursor
      if (!textAfterAt.includes(" ") && !textAfterAt.includes("\n")) {
        setMentionSearch(textAfterAt);
        setMentionStartIndex(atIndex);
        setShowMentions(true);
        return;
      }
    }
    
    setShowMentions(false);
    setMentionSearch("");
    setMentionStartIndex(-1);
  };

  const insertMention = (user) => {
    const displayName = user.display_name || user.email;
    const textBeforeAt = value.substring(0, mentionStartIndex);
    const cursor = textareaRef.current?.selectionStart || value.length;
    const textAfterCursor = value.substring(cursor);
    
    // Insert clean display text
    const newValue = textBeforeAt + `@${displayName} ` + textAfterCursor;
    
    setValue(newValue);
    setMentionedUsers(prev => [...prev, { id: user.id, name: displayName }]);
    setShowMentions(false);
    setMentionSearch("");
    setMentionStartIndex(-1);
    
    // Focus back on textarea
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 0);
  };

  const handleSubmit = () => {
    if (!value.trim()) return;
    
    // Validate: require at least one mention
    if (mentionedUsers.length === 0) {
      alert("⚠️ يجب الإشارة إلى شخص واحد على الأقل (@mention) قبل إرسال التعليق");
      return;
    }
    
    // Get mentioned user IDs
    const mentionedUserIds = mentionedUsers.map(m => m.id);
    
    onSubmit(value, mentionedUserIds);
    setValue("");
    setMentionedUsers([]);
  };

  const handleKeyDown = (e) => {
    if (showMentions) {
      if (e.key === "Escape") {
        setShowMentions(false);
        e.preventDefault();
      }
    }
  };

  return (
    <div className="relative">
      <div className="flex gap-3">
        <div className="flex-1 relative">
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="min-h-[80px]"
          />
          
          {/* Mention Dropdown */}
          {showMentions && filteredUsers.length > 0 && (
            <div className="absolute bottom-full mb-1 right-0 w-72 bg-white border rounded-lg shadow-lg z-50 max-h-48 overflow-y-auto">
              <div className="p-2 border-b bg-gray-50 text-xs text-gray-500 flex items-center gap-1">
                <AtSign className="w-3 h-3" />
                اختر مستخدم للإشارة إليه
              </div>
              {filteredUsers.slice(0, 10).map((user) => (
                <button
                  key={user.id}
                  onClick={() => insertMention(user)}
                  className="w-full flex items-center gap-3 p-2 hover:bg-teal-50 transition-colors text-right"
                >
                  {user.profile_image ? (
                    <img
                      src={user.profile_image}
                      alt={user.display_name || user.email}
                      className="w-8 h-8 rounded-full object-cover border border-gray-200"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-sm font-medium">
                      {(user.display_name || user.email || "؟").charAt(0)}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {user.display_name || user.email}
                    </p>
                    {user.display_name && (
                      <p className="text-xs text-gray-500 truncate">{user.email}</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
        
        <Button
          onClick={handleSubmit}
          disabled={!value.trim() || mentionedUsers.length === 0 || disabled}
          title={mentionedUsers.length === 0 ? "يجب الإشارة إلى شخص واحد على الأقل" : ""}
          className="bg-teal-600 hover:bg-teal-700 self-end"
        >
          <Send className="w-4 h-4" />
        </Button>
      </div>
      
      <div className="mt-2 flex items-start gap-2">
        <p className="text-xs text-gray-500">
          📌 <span className="font-semibold">مطلوب:</span> اذكر شخص واحد على الأقل بـ @ قبل الإرسال
        </p>
        {mentionedUsers.length > 0 && (
          <p className="text-xs text-green-600 font-semibold">
            ✓ {mentionedUsers.length} مذكور
          </p>
        )}
      </div>
    </div>
  );
});

export default CommentMentionInput;