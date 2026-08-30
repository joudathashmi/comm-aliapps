import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Plus, 
  Trash2, 
  Copy, 
  MoreVertical,
  CircleDot,
  Type,
  Calendar as CalendarIcon,
  Paperclip,
  GripVertical,
  Hash,
  Mail,
  Phone,
  Link as LinkIcon
} from "lucide-react";

const fieldTypeLabels = {
  choice: "اختيار",
  text: "نص",
  number: "رقم",
  email: "بريد إلكتروني",
  phone: "رقم جوال",
  url: "رابط URL",
  date: "تاريخ",
  date_range: "نطاق تاريخ",
  attachment: "مرفق"
};

const fieldTypeIcons = {
  choice: CircleDot,
  text: Type,
  number: Hash,
  email: Mail,
  phone: Phone,
  url: LinkIcon,
  date: CalendarIcon,
  date_range: CalendarIcon,
  attachment: Paperclip
};

const textValidationTypes = {
  contains: "يحتوي على",
  notContains: "لا يحتوي على"
};

const numberValidationTypes = {
  greaterThan: "أكبر من",
  lessThan: "أصغر من",
  greaterThanOrEqual: "أكبر من أو يساوي",
  lessThanOrEqual: "أصغر من أو يساوي",
  equals: "يساوي",
  notEquals: "لا يساوي",
  between: "بين",
  notBetween: "ليست بين",
  isInteger: "عدد صحيح"
};

export default function FormBuilder({ fields, onChange, attachments, onAttachmentsChange }) {
  // Merge fields and attachments into one list with proper typing
  const items = React.useMemo(() => {
    const fieldItems = fields.map(f => ({ ...f, itemType: 'field' }));
    const attachmentItems = attachments.map(a => ({ ...a, type: 'attachment', itemType: 'attachment' }));
    return [...fieldItems, ...attachmentItems].sort((a, b) => {
      const orderA = a.order !== undefined ? a.order : 999999;
      const orderB = b.order !== undefined ? b.order : 999999;
      return orderA - orderB;
    });
  }, [fields, attachments]);

  const updateItems = (newItems) => {
    // Split back into fields and attachments with order
    const newFields = newItems
      .filter(item => item.itemType === 'field')
      .map((item, index) => {
        const { itemType, ...field } = item;
        return { ...field, order: index };
      });
    
    const newAttachments = newItems
      .filter(item => item.itemType === 'attachment')
      .map((item, index) => {
        const { itemType, type, ...attachment } = item;
        return { 
          id: attachment.id,
          name: attachment.name,
          required: attachment.required,
          allowMultiple: attachment.allowMultiple || false,
          order: index 
        };
      });
    
    onChange(newFields);
    onAttachmentsChange(newAttachments);
  };

  const handleDragEnd = (result) => {
    if (!result.destination) return;

    const newItems = Array.from(items);
    const [reorderedItem] = newItems.splice(result.source.index, 1);
    newItems.splice(result.destination.index, 0, reorderedItem);

    updateItems(newItems);
  };

  const addItem = (type) => {
    if (type === 'attachment') {
      const newAttachment = {
        id: Date.now().toString(),
        name: '',
        required: false,
        allowMultiple: false,
        order: items.length
      };
      onAttachmentsChange([...attachments, newAttachment]);
    } else {
      const newField = {
        id: Date.now().toString(),
        type: type,
        label: "السؤال",
        required: false,
        order: items.length,
        ...(type === 'choice' && {
          options: ["الخيار 1", "الخيار 2"],
          allowMultiple: false,
          allowOther: false,
          randomizeOptions: false,
          asDropdown: false
        }),
        ...(type === 'text' && {
          longAnswer: false,
          validation: {
            enabled: false,
            type: 'contains',
            value: ''
          },
          lengthValidation: {
            enabled: false,
            minLength: null,
            maxLength: null
          }
        }),
        ...(type === 'number' && {
          validation: {
            enabled: false,
            type: 'greaterThan',
            value: null,
            value2: null
          },
          lengthValidation: {
            enabled: false,
            minLength: null,
            maxLength: null
          }
        }),
        ...(type === 'email' && {
          validation: {
            enabled: true,
            type: 'email'
          }
        }),
        ...(type === 'phone' && {
          validation: {
            enabled: true,
            type: 'phone'
          }
        }),
        ...(type === 'url' && {
          validation: {
            enabled: true,
            type: 'url'
          }
        })
      };
      onChange([...fields, newField]);
    }
  };

  const updateItem = (id, updates) => {
    const newItems = items.map(item => 
      item.id === id ? { ...item, ...updates } : item
    );
    updateItems(newItems);
  };

  const deleteItem = (id) => {
    const newItems = items.filter(item => item.id !== id);
    updateItems(newItems);
  };

  const duplicateItem = (item) => {
    const newItem = {
      ...item,
      id: Date.now().toString()
    };
    const index = items.findIndex(i => i.id === item.id);
    const newItems = [...items];
    newItems.splice(index + 1, 0, newItem);
    updateItems(newItems);
  };

  const addOption = (itemId) => {
    const item = items.find(i => i.id === itemId);
    const newOptions = [...item.options, `الخيار ${item.options.length + 1}`];
    updateItem(itemId, { options: newOptions });
  };

  const updateOption = (itemId, optionIndex, value) => {
    const item = items.find(i => i.id === itemId);
    const newOptions = [...item.options];
    newOptions[optionIndex] = value;
    updateItem(itemId, { options: newOptions });
  };

  const deleteOption = (itemId, optionIndex) => {
    const item = items.find(i => i.id === itemId);
    const newOptions = item.options.filter((_, i) => i !== optionIndex);
    updateItem(itemId, { options: newOptions });
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="text-center mb-6">
        <h3 className="text-2xl font-bold mb-2">تصميم النموذج</h3>
        <p className="text-gray-600">أضافة تفاصيل النموذج سيحتاج المستخدمون إلى الإدخال عند ملء القالب.</p>
      </div>

      {/* Add Field Buttons - RTL */}
      <div className="flex justify-start items-center gap-3 flex-wrap">
        <Button
          onClick={() => addItem('choice')}
          className="bg-blue-600 hover:bg-blue-700"
        >
          <Plus className="w-5 h-5 ml-2" />
          إضافة جديد
        </Button>
        <div className="flex gap-2 border rounded-lg p-1 bg-white flex-wrap">
          {['choice', 'text', 'number', 'email', 'phone', 'url', 'date', 'date_range', 'attachment'].map((type) => {
            const Icon = fieldTypeIcons[type];
            return (
              <Button
                key={type}
                variant="ghost"
                onClick={() => addItem(type)}
                className="flex items-center gap-2 hover:bg-gray-100"
              >
                <Icon className="w-4 h-4" />
                {fieldTypeLabels[type]}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Items List with Drag & Drop */}
      {items.length === 0 ? (
        <Card className="p-12 text-center">
          <div className="text-gray-400 mb-4">
            <Plus className="w-16 h-16 mx-auto mb-3" />
            <p className="text-lg font-medium">لم يتم إضافة حقول بعد</p>
            <p className="text-sm">اختر نوع الحقل من الأعلى للبدء</p>
          </div>
        </Card>
      ) : (
        <DragDropContext onDragEnd={handleDragEnd}>
          <Droppable droppableId="form-items">
            {(provided, snapshot) => (
              <div
                {...provided.droppableProps}
                ref={provided.innerRef}
                className="space-y-4"
              >
                {items.map((item, index) => (
                  <Draggable key={item.id} draggableId={item.id} index={index}>
                    {(provided, snapshot) => (
                      <Card
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        className={`p-6 transition-all ${
                          item.type === 'attachment' ? 'bg-blue-50 border-blue-200' : ''
                        } ${
                          snapshot.isDragging 
                            ? 'shadow-2xl ring-2 ring-blue-500 rotate-1 scale-105' 
                            : 'hover:shadow-lg'
                        }`}
                      >
                        {/* Item Actions with Drag Handle */}
                        <div className="flex items-center gap-2 mb-4 pb-3 border-b">
                          <div
                            {...provided.dragHandleProps}
                            className="cursor-grab active:cursor-grabbing p-1 hover:bg-gray-200 rounded transition-colors"
                          >
                            <GripVertical className="w-5 h-5 text-gray-400" />
                          </div>
                          
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteItem(item.id)}
                            className="text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                          
                          {item.type !== 'attachment' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => duplicateItem(item)}
                              className="text-gray-500 hover:text-gray-700"
                            >
                              <Copy className="w-4 h-4" />
                            </Button>
                          )}
                          
                          {item.type === 'attachment' ? (
                            <div className="flex items-center gap-2 mr-2">
                              <Paperclip className="w-5 h-5 text-blue-600" />
                              <span className="font-medium text-blue-900">مرفق</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 mr-2">
                              {React.createElement(fieldTypeIcons[item.type], { className: "w-5 h-5 text-gray-600" })}
                              <span className="font-medium text-gray-700">{fieldTypeLabels[item.type]}</span>
                            </div>
                          )}
                        </div>

                        {/* Item Content */}
                        {item.type === 'attachment' ? (
                          <>
                            <div className="mb-4">
                              <Input
                                value={item.name}
                                onChange={(e) => updateItem(item.id, { name: e.target.value })}
                                className="text-lg font-medium"
                                placeholder="مثال: أرفق صورة الفاتورة"
                              />
                            </div>
                            <div className="flex items-center justify-end gap-6 pt-4 border-t border-blue-200">
                              <div className="flex items-center gap-2">
                                <Label className="text-sm">السماح برفع أكثر من مرفق</Label>
                                <Switch
                                  checked={item.allowMultiple}
                                  onCheckedChange={(checked) => updateItem(item.id, { allowMultiple: checked })}
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <Label className="text-sm">إجباري</Label>
                                <Switch
                                  checked={item.required}
                                  onCheckedChange={(checked) => updateItem(item.id, { required: checked })}
                                />
                              </div>
                            </div>
                          </>
                        ) : (
                          <>
                            {/* Field Label */}
                            <div className="mb-4">
                              <Input
                                value={item.label}
                                onChange={(e) => updateItem(item.id, { label: e.target.value })}
                                className="text-lg font-medium border-0 border-b-2 border-blue-600 rounded-none px-0 focus-visible:ring-0"
                                placeholder="السؤال"
                              />
                            </div>

                            {/* Field Type Specific Content */}
                            {item.type === 'choice' && (
                              <div className="space-y-3 mb-4">
                                {item.options.map((option, optionIndex) => (
                                  <div key={optionIndex} className="flex items-center gap-3">
                                    <CircleDot className="w-5 h-5 text-gray-400" />
                                    <Input
                                      value={option}
                                      onChange={(e) => updateOption(item.id, optionIndex, e.target.value)}
                                      className="flex-1"
                                      placeholder={`الخيار ${optionIndex + 1}`}
                                    />
                                    {item.options.length > 2 && (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => deleteOption(item.id, optionIndex)}
                                        className="text-gray-400 hover:text-red-600"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    )}
                                  </div>
                                ))}
                                
                                {item.allowOther && (
                                  <div className="flex items-center gap-3">
                                    <CircleDot className="w-5 h-5 text-gray-400" />
                                    <Input
                                      value="غير ذلك"
                                      disabled
                                      className="flex-1 bg-gray-50"
                                    />
                                  </div>
                                )}

                                <div className="flex gap-2 pt-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => addOption(item.id)}
                                    className="text-blue-600 hover:text-blue-700"
                                  >
                                    <Plus className="w-4 h-4 ml-1" />
                                    إضافة خيار
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => updateItem(item.id, { allowOther: !item.allowOther })}
                                    className="text-blue-600 hover:text-blue-700"
                                  >
                                    <Plus className="w-4 h-4 ml-1" />
                                    {item.allowOther ? 'إزالة' : 'إضافة'} خيار "أخرى"
                                  </Button>
                                </div>
                              </div>
                            )}

                            {item.type === 'text' && (
                              <div className="space-y-4 mb-4">
                                <Input
                                  placeholder={item.longAnswer ? "إجابة طويلة..." : "أدخل إجابتك"}
                                  disabled
                                  className="bg-gray-50"
                                />

                                {/* Text Validation */}
                                <div className="bg-gray-50 p-4 rounded-lg space-y-3">
                                  <div className="flex items-center gap-2">
                                    <Switch
                                      checked={item.validation?.enabled}
                                      onCheckedChange={(checked) => updateItem(item.id, {
                                        validation: { ...item.validation, enabled: checked }
                                      })}
                                    />
                                    <Label className="text-sm font-semibold">تفعيل قيود النص</Label>
                                  </div>
                                  
                                  {item.validation?.enabled && (
                                    <div className="grid grid-cols-2 gap-3">
                                      <Select
                                        value={item.validation?.type || 'contains'}
                                        onValueChange={(value) => updateItem(item.id, {
                                          validation: { ...item.validation, type: value }
                                        })}
                                      >
                                        <SelectTrigger>
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {Object.entries(textValidationTypes).map(([key, label]) => (
                                            <SelectItem key={key} value={key}>{label}</SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                      <Input
                                        placeholder="القيمة"
                                        value={item.validation?.value || ''}
                                        onChange={(e) => updateItem(item.id, {
                                          validation: { ...item.validation, value: e.target.value }
                                        })}
                                      />
                                    </div>
                                  )}
                                </div>

                                {/* Length Validation */}
                                <div className="bg-gray-50 p-4 rounded-lg space-y-3">
                                  <div className="flex items-center gap-2">
                                    <Switch
                                      checked={item.lengthValidation?.enabled}
                                      onCheckedChange={(checked) => updateItem(item.id, {
                                        lengthValidation: { ...item.lengthValidation, enabled: checked }
                                      })}
                                    />
                                    <Label className="text-sm font-semibold">قيود الطول</Label>
                                  </div>
                                  
                                  {item.lengthValidation?.enabled && (
                                    <div className="grid grid-cols-2 gap-3">
                                      <div>
                                        <Label className="text-xs text-gray-600">الحد الأدنى للعدد</Label>
                                        <Input
                                          type="number"
                                          placeholder="الحد الأدنى"
                                          value={item.lengthValidation?.minLength || ''}
                                          onChange={(e) => updateItem(item.id, {
                                            lengthValidation: { 
                                              ...item.lengthValidation, 
                                              minLength: e.target.value ? parseInt(e.target.value) : null 
                                            }
                                          })}
                                        />
                                      </div>
                                      <div>
                                        <Label className="text-xs text-gray-600">الحد الأعلى للعدد</Label>
                                        <Input
                                          type="number"
                                          placeholder="الحد الأعلى"
                                          value={item.lengthValidation?.maxLength || ''}
                                          onChange={(e) => updateItem(item.id, {
                                            lengthValidation: { 
                                              ...item.lengthValidation, 
                                              maxLength: e.target.value ? parseInt(e.target.value) : null 
                                            }
                                          })}
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}

                            {item.type === 'number' && (
                              <div className="space-y-4 mb-4">
                                <Input
                                  type="number"
                                  placeholder="أدخل رقم"
                                  disabled
                                  className="bg-gray-50"
                                />

                                {/* Number Validation */}
                                <div className="bg-gray-50 p-4 rounded-lg space-y-3">
                                  <div className="flex items-center gap-2">
                                    <Switch
                                      checked={item.validation?.enabled}
                                      onCheckedChange={(checked) => updateItem(item.id, {
                                        validation: { ...item.validation, enabled: checked }
                                      })}
                                    />
                                    <Label className="text-sm font-semibold">تفعيل قيود الرقم</Label>
                                  </div>
                                  
                                  {item.validation?.enabled && (
                                    <div className="space-y-3">
                                      <Select
                                        value={item.validation?.type || 'greaterThan'}
                                        onValueChange={(value) => updateItem(item.id, {
                                          validation: { ...item.validation, type: value }
                                        })}
                                      >
                                        <SelectTrigger>
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {Object.entries(numberValidationTypes).map(([key, label]) => (
                                            <SelectItem key={key} value={key}>{label}</SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                      
                                      {item.validation?.type !== 'isInteger' && (
                                        item.validation?.type === 'between' || item.validation?.type === 'notBetween' ? (
                                          <div className="grid grid-cols-2 gap-3">
                                            <Input
                                              type="number"
                                              placeholder="من"
                                              value={item.validation?.value || ''}
                                              onChange={(e) => updateItem(item.id, {
                                                validation: { ...item.validation, value: e.target.value }
                                              })}
                                            />
                                            <Input
                                              type="number"
                                              placeholder="إلى"
                                              value={item.validation?.value2 || ''}
                                              onChange={(e) => updateItem(item.id, {
                                                validation: { ...item.validation, value2: e.target.value }
                                              })}
                                            />
                                          </div>
                                        ) : (
                                          <Input
                                            type="number"
                                            placeholder="القيمة"
                                            value={item.validation?.value || ''}
                                            onChange={(e) => updateItem(item.id, {
                                              validation: { ...item.validation, value: e.target.value }
                                            })}
                                          />
                                        )
                                      )}
                                    </div>
                                  )}
                                </div>

                                {/* Length Validation for Numbers */}
                                <div className="bg-gray-50 p-4 rounded-lg space-y-3">
                                  <div className="flex items-center gap-2">
                                    <Switch
                                      checked={item.lengthValidation?.enabled}
                                      onCheckedChange={(checked) => updateItem(item.id, {
                                        lengthValidation: { ...item.lengthValidation, enabled: checked }
                                      })}
                                    />
                                    <Label className="text-sm font-semibold">قيود الطول</Label>
                                  </div>
                                  
                                  {item.lengthValidation?.enabled && (
                                    <div className="grid grid-cols-2 gap-3">
                                      <div>
                                        <Label className="text-xs text-gray-600">الحد الأدنى للعدد</Label>
                                        <Input
                                          type="number"
                                          placeholder="الحد الأدنى"
                                          value={item.lengthValidation?.minLength || ''}
                                          onChange={(e) => updateItem(item.id, {
                                            lengthValidation: { 
                                              ...item.lengthValidation, 
                                              minLength: e.target.value ? parseInt(e.target.value) : null 
                                            }
                                          })}
                                        />
                                      </div>
                                      <div>
                                        <Label className="text-xs text-gray-600">الحد الأعلى للعدد</Label>
                                        <Input
                                          type="number"
                                          placeholder="الحد الأعلى"
                                          value={item.lengthValidation?.maxLength || ''}
                                          onChange={(e) => updateItem(item.id, {
                                            lengthValidation: { 
                                              ...item.lengthValidation, 
                                              maxLength: e.target.value ? parseInt(e.target.value) : null 
                                            }
                                          })}
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}

                            {item.type === 'email' && (
                              <div className="mb-4">
                                <Input
                                  type="email"
                                  placeholder="example@domain.com"
                                  disabled
                                  className="bg-gray-50"
                                />
                              </div>
                            )}

                            {item.type === 'phone' && (
                              <div className="mb-4">
                                <Input
                                  type="tel"
                                  placeholder="05xxxxxxxx"
                                  disabled
                                  className="bg-gray-50"
                                  dir="ltr"
                                />
                              </div>
                            )}

                            {item.type === 'url' && (
                              <div className="mb-4">
                                <Input
                                  type="url"
                                  placeholder="https://example.com"
                                  disabled
                                  className="bg-gray-50"
                                  dir="ltr"
                                />
                              </div>
                            )}

                            {item.type === 'date' && (
                              <div className="mb-4">
                                <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                                  <CalendarIcon className="w-5 h-5 text-gray-400" />
                                  <span className="text-gray-400">الرجاء إدخال التاريخ (yyyy g/M/d)</span>
                                </div>
                              </div>
                            )}

                            {item.type === 'date_range' && (
                              <div className="mb-4">
                                <div className="grid grid-cols-2 gap-3">
                                  <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                                    <CalendarIcon className="w-5 h-5 text-gray-400" />
                                    <span className="text-gray-400 text-sm">من: (yyyy g/M/d)</span>
                                  </div>
                                  <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                                    <CalendarIcon className="w-5 h-5 text-gray-400" />
                                    <span className="text-gray-400 text-sm">إلى: (yyyy g/M/d)</span>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Field Options */}
                            <div className="flex items-center justify-between pt-4 border-t">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <MoreVertical className="w-5 h-5" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start">
                                  {item.type === 'choice' && (
                                    <>
                                      <DropdownMenuItem
                                        onClick={() => updateItem(item.id, { randomizeOptions: !item.randomizeOptions })}
                                      >
                                        {item.randomizeOptions ? '✓ ' : ''}تبديل ترتيب الخيارات عشوائياً
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => updateItem(item.id, { asDropdown: !item.asDropdown })}
                                      >
                                        {item.asDropdown ? '✓ ' : ''}القائمة المنسدلة
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                  <DropdownMenuItem
                                    onClick={() => {
                                      const subtitle = prompt('أدخل العنوان الفرعي:');
                                      if (subtitle) updateItem(item.id, { subtitle });
                                    }}
                                  >
                                    عنوان فرعي
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>

                              <div className="flex items-center gap-4">
                                <div className="flex items-center gap-2">
                                  <Label className="text-sm">إجباري</Label>
                                  <Switch
                                    checked={item.required}
                                    onCheckedChange={(checked) => updateItem(item.id, { required: checked })}
                                  />
                                </div>

                                {item.type === 'text' && (
                                  <div className="flex items-center gap-2">
                                    <Label className="text-sm">إجابة طويلة</Label>
                                    <Switch
                                      checked={item.longAnswer}
                                      onCheckedChange={(checked) => updateItem(item.id, { longAnswer: checked })}
                                    />
                                  </div>
                                )}

                                {item.type === 'choice' && (
                                  <div className="flex items-center gap-2">
                                    <Label className="text-sm">إجابات متعددة</Label>
                                    <Switch
                                      checked={item.allowMultiple}
                                      onCheckedChange={(checked) => updateItem(item.id, { allowMultiple: checked })}
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          </>
                        )}
                      </Card>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      )}

      {/* Bottom Add Button */}
      {items.length > 0 && (
        <div className="flex justify-start pt-4">
          <Button
            onClick={() => addItem('choice')}
            className="bg-blue-600 hover:bg-blue-700"
          >
            <Plus className="w-5 h-5 ml-2" />
            إضافة جديد
          </Button>
        </div>
      )}
    </div>
  );
}