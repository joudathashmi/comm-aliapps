import React, { useState, useRef, useEffect } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

const MentionInput = React.forwardRef(({ 
  value = "", 
  onChange, 
  placeholder = "اكتب تعليق... (استخدم @ للإشارة إلى مستخدم)",
  users = [],
  className = ""
}, ref) => {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [mentionStart, setMentionStart] = useState(-1);
  const [searchTerm, setSearchTerm] = useState("");
  // ✅ حفظ المستخدمين المذكورين كـ state مستقل (لا نعتمد على regex)
  const [mentionedUsers, setMentionedUsers] = useState([]);
  const textareaRef = useRef(null);
  const searchInputRef = useRef(null);

  // ✅ عندما يُمسح النص من الخارج (مثل بعد إرسال التعليق)، امسح المذكورين أيضاً
  useEffect(() => {
    if (!value || value.trim() === "") {
      setMentionedUsers([]);
    }
  }, [value]);

  const handleInputChange = (e) => {
    const newValue = e.target.value;
    onChange(newValue);
    
    // ✅ مزامنة mentionedUsers مع النص - أزل المذكورين الذين حُذفت mentions ديهم
    setMentionedUsers(prev => prev.filter(u => {
      const displayName = u.display_name || u.full_name || u.email;
      return newValue.includes(`@${displayName}[${u.email}]`);
    }));

    const cursorPosition = e.target.selectionStart;
    const textBeforeCursor = newValue.substring(0, cursorPosition);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');

    if (lastAtIndex !== -1) {
      const textAfterAt = textBeforeCursor.substring(lastAtIndex + 1);
      
      // تحقق من عدم وجود مسافة بعد @
      if (!textAfterAt.includes(' ')) {
        setMentionStart(lastAtIndex);
        setSearchTerm("");
        setSuggestions(users);
        setShowSuggestions(users.length > 0);
        setSelectedIndex(0);
        
        // التركيز على حقل البحث بعد قليل
        setTimeout(() => {
          if (searchInputRef.current) {
            searchInputRef.current.focus();
          }
        }, 100);
      } else {
        setShowSuggestions(false);
        setSearchTerm("");
      }
    } else {
      setShowSuggestions(false);
      setSearchTerm("");
    }
  };

  // فلترة المستخدمين بناءً على البحث وترتيبهم حسب الرقم الوظيفي
  const filteredSuggestions = React.useMemo(() => {
    let filtered = suggestions;
    
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();
      filtered = suggestions.filter(user => {
        const displayName = (user.display_name || user.full_name || user.email).toLowerCase();
        const email = (user.email || "").toLowerCase();
        const employeeNumber = (user.employee_number || "").toLowerCase();
        
        return displayName.includes(search) || 
               email.includes(search) || 
               employeeNumber.includes(search);
      });
    }
    
    // ترتيب حسب الرقم الوظيفي
    return filtered.sort((a, b) => {
      const numA = parseInt(a.employee_number) || 999999;
      const numB = parseInt(b.employee_number) || 999999;
      return numA - numB;
    });
  }, [suggestions, searchTerm]);

  const insertMention = (user) => {
    const displayName = user.display_name || user.full_name || user.email;
    const beforeMention = value.substring(0, mentionStart);
    const afterMention = value.substring(textareaRef.current.selectionStart);
    // نضع الاسم في النص + البريد مخفي بين أقواس
    const newValue = `${beforeMention}@${displayName}[${user.email}] ${afterMention}`;
    
    onChange(newValue);
    // ✅ حفظ المستخدم المذكور في الـ state
    setMentionedUsers(prev => prev.some(u => u.id === user.id) ? prev : [...prev, user]);
    setShowSuggestions(false);
    setSearchTerm("");
    
    // إعادة التركيز على textarea
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const newCursorPos = mentionStart + displayName.length + user.email.length + 4;
        textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
      }
    }, 0);
  };

  const handleKeyDown = (e) => {
    if (!showSuggestions) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => {
        const newIndex = (prev + 1) % filteredSuggestions.length;
        scrollToSelectedItem(newIndex);
        return newIndex;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => {
        const newIndex = (prev - 1 + filteredSuggestions.length) % filteredSuggestions.length;
        scrollToSelectedItem(newIndex);
        return newIndex;
      });
    } else if (e.key === 'Enter' && filteredSuggestions.length > 0) {
      e.preventDefault();
      insertMention(filteredSuggestions[selectedIndex]);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setSearchTerm("");
    }
  };

  const scrollToSelectedItem = (index) => {
    setTimeout(() => {
      const element = document.querySelector(`[data-suggestion-index="${index}"]`);
      if (element) {
        element.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }, 0);
  };

  // تعريض دوال استخراج المستخدمين المشار إليهم للمكون الأب
  React.useImperativeHandle(ref, () => ({
    getMentions: () => mentionedUsers.map(u => u.email),
    getMentionedUserIds: () => mentionedUsers.map(u => u.id),
    hasMentions: () => mentionedUsers.length > 0,
    // مسح المذكورين (يُستدعى بعد الإرسال)
    clearMentions: () => setMentionedUsers([]),
  }));

  return (
    <div className="relative">
      <Textarea
        ref={textareaRef}
        value={value}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={className}
        dir="rtl"
      />
      
      {showSuggestions && (
        <div className="absolute z-50 w-full bottom-full mb-1 bg-white border-2 border-teal-400 rounded-lg shadow-xl overflow-hidden" dir="rtl">
          {/* حقل البحث */}
          <div className="p-3 border-b bg-gray-50">
            <div className="relative">
              <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setSelectedIndex(0);
                }}
                placeholder="ابحث عن مستخدم..."
                className="pr-10 h-9 text-sm"
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
                    e.preventDefault();
                    handleKeyDown(e);
                  }
                }}
              />
            </div>
          </div>

          {/* قائمة المستخدمين */}
          <div className="max-h-64 overflow-y-auto">
            {filteredSuggestions.length === 0 ? (
              <div className="px-4 py-8 text-center text-gray-500 text-sm">
                لا توجد نتائج
              </div>
            ) : (
              filteredSuggestions.map((user, index) => {
                const displayName = user.display_name || user.full_name || user.email;
                return (
                  <div key={user.id}>
                    <div
                      data-suggestion-index={index}
                      onClick={() => insertMention(user)}
                      className={`px-4 py-3 cursor-pointer transition-colors ${
                        index === selectedIndex ? 'bg-teal-50 border-r-4 border-teal-500' : 'hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {/* صورة المستخدم */}
                        <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-blue-600 rounded-full flex items-center justify-center shrink-0 overflow-hidden">
                          {user.profile_image ? (
                            <img 
                              src={user.profile_image} 
                              alt={displayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-white font-bold text-sm">
                              {displayName.charAt(0)}
                            </span>
                          )}
                        </div>
                        
                        {/* معلومات المستخدم */}
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-gray-900 truncate">{displayName}</div>
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            {user.employee_number && (
                              <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-medium">
                                #{user.employee_number}
                              </span>
                            )}
                            <span className="truncate">{user.email}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* خط فاصل بين المستخدمين */}
                    {index < filteredSuggestions.length - 1 && (
                      <div className="border-b border-gray-200"></div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
});

MentionInput.displayName = "MentionInput";

export default MentionInput;