import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import { Upload, Trash2, PenTool, Maximize2, Download, Pencil, Check, GripVertical } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";

function InlineNameEditor({ value, onSave, color = "teal" }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(value || '');

  useEffect(() => { setName(value || ''); }, [value]);

  const colorMap = {
    teal: { btn: 'text-teal-600 hover:bg-teal-50', ring: 'focus:ring-teal-400', save: 'text-teal-600 hover:text-teal-800' },
    purple: { btn: 'text-purple-600 hover:bg-purple-50', ring: 'focus:ring-purple-400', save: 'text-purple-600 hover:text-purple-800' },
  };
  const c = colorMap[color];
  if (editing) {
    return (
      <div className="flex items-center gap-1 flex-1">
        <input
          autoFocus
          value={name}
          onChange={e => setName(e.target.value)}
          className={`flex-1 text-sm border border-gray-300 rounded px-2 py-0.5 focus:outline-none focus:ring-1 ${c.ring}`}
          placeholder="اسم التوقيع..."
          onKeyDown={e => { if (e.key === 'Enter') { onSave(name); setEditing(false); } if (e.key === 'Escape') setEditing(false); }}
        />
        <button onClick={() => { onSave(name); setEditing(false); }} className={`p-1 rounded ${c.save}`} title="حفظ">
          <Check className="w-4 h-4" />
        </button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1 flex-1">
      <span className="text-sm text-gray-700 font-medium">{value || <span className="text-gray-400 italic text-xs">بدون اسم</span>}</span>
      <button onClick={() => setEditing(true)} className={`p-1 rounded transition-opacity ${c.btn}`} title="تعديل الاسم">
        <Pencil className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

// ترتيب العناصر: الأقدم أولاً (created_date أو sort_order)
function sortItems(items) {
  return [...items].sort((a, b) => {
    if (a.sort_order !== undefined && b.sort_order !== undefined) {
      return a.sort_order - b.sort_order;
    }
    return new Date(a.created_date) - new Date(b.created_date);
  });
}

export default function UserSignaturesTab({ userId, userEmail, userName }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploadingSignature, setUploadingSignature] = useState(false);
  const [uploadingStamp, setUploadingStamp] = useState(false);
  const [sortedSignatures, setSortedSignatures] = useState([]);
  const [sortedStamps, setSortedStamps] = useState([]);

  const { data: signatures = [], isLoading: loadingSigs } = useQuery({
    queryKey: ['user-signatures', userId],
    queryFn: () => base44.entities.UserSignature.filter({ user_id: userId }),
    enabled: !!userId,
  });

  const { data: stamps = [], isLoading: loadingStamps } = useQuery({
    queryKey: ['user-stamps', userId],
    queryFn: () => base44.entities.UserStamp.filter({ user_id: userId }),
    enabled: !!userId,
  });

  useEffect(() => { setSortedSignatures(sortItems(signatures)); }, [signatures]);
  useEffect(() => { setSortedStamps(sortItems(stamps)); }, [stamps]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['user-signatures', userId] });
    queryClient.invalidateQueries({ queryKey: ['user-stamps', userId] });
  };

  // حفظ ترتيب جديد في قاعدة البيانات
  const saveOrder = async (items, entityName) => {
    const updates = items.map((item, idx) => ({ id: item.id, sort_order: idx }));
    await base44.entities[entityName].bulkUpdate(updates);
  };

  const handleSigDragEnd = async (result) => {
    if (!result.destination) return;
    const reordered = Array.from(sortedSignatures);
    const [moved] = reordered.splice(result.source.index, 1);
    reordered.splice(result.destination.index, 0, moved);
    setSortedSignatures(reordered);
    await saveOrder(reordered, 'UserSignature');
    toast({ title: "✅ تم حفظ الترتيب" });
  };

  const handleStampDragEnd = async (result) => {
    if (!result.destination) return;
    const reordered = Array.from(sortedStamps);
    const [moved] = reordered.splice(result.source.index, 1);
    reordered.splice(result.destination.index, 0, moved);
    setSortedStamps(reordered);
    await saveOrder(reordered, 'UserStamp');
    toast({ title: "✅ تم حفظ الترتيب" });
  };

  const handleUploadSignature = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingSignature(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      await base44.entities.UserSignature.create({
        user_id: userId, user_email: userEmail, user_name: userName,
        signature_image_url: file_url, is_active: true,
        sort_order: sortedSignatures.length,
      });
      toast({ title: "✅ تم رفع التوقيع بنجاح" });
      refresh();
    } catch (err) {
      toast({ title: "❌ خطأ: " + err.message, variant: "destructive" });
    }
    setUploadingSignature(false);
    e.target.value = '';
  };

  const handleUploadStamp = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingStamp(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      await base44.entities.UserStamp.create({
        user_id: userId, user_email: userEmail, user_name: userName,
        stamp_image_url: file_url, is_active: true,
        sort_order: sortedStamps.length,
      });
      toast({ title: "✅ تم رفع الختم بنجاح" });
      refresh();
    } catch (err) {
      toast({ title: "❌ خطأ: " + err.message, variant: "destructive" });
    }
    setUploadingStamp(false);
    e.target.value = '';
  };

  const handleDeleteSignature = async (id) => {
    await base44.entities.UserSignature.delete(id);
    toast({ title: "✅ تم حذف التوقيع" });
    refresh();
  };

  const handleDeleteStamp = async (id) => {
    await base44.entities.UserStamp.delete(id);
    toast({ title: "✅ تم حذف الختم" });
    refresh();
  };

  const toggleSignatureActive = async (sig) => {
    await base44.entities.UserSignature.update(sig.id, { is_active: !sig.is_active });
    refresh();
  };

  const toggleStampActive = async (stamp) => {
    await base44.entities.UserStamp.update(stamp.id, { is_active: !stamp.is_active });
    refresh();
  };

  const saveSignatureName = async (id, name) => {
    await base44.entities.UserSignature.update(id, { label: name });
    refresh();
    toast({ title: "✅ تم حفظ اسم التوقيع" });
  };

  const saveStampName = async (id, name) => {
    await base44.entities.UserStamp.update(id, { label: name });
    refresh();
    toast({ title: "✅ تم حفظ اسم الختم" });
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* التوقيعات */}
      <Card className="shadow-lg border-none">
        <CardHeader className="border-b bg-gradient-to-r from-teal-50 to-white">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <PenTool className="w-5 h-5 text-teal-600" />
                التوقيعات
              </CardTitle>
              <p className="text-sm text-gray-500 mt-1">توقيعات المستخدم المخزنة في النظام</p>
            </div>
            <label className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium cursor-pointer transition-colors ${uploadingSignature ? 'bg-gray-400' : 'bg-teal-600 hover:bg-teal-700'}`}>
              <Upload className="w-4 h-4" />
              {uploadingSignature ? 'جاري الرفع...' : 'رفع توقيع'}
              <input type="file" accept="image/*" className="hidden" onChange={handleUploadSignature} disabled={uploadingSignature} />
            </label>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {loadingSigs ? (
            <p className="text-center text-gray-400 py-4">جاري التحميل...</p>
          ) : sortedSignatures.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <PenTool className="w-12 h-12 mx-auto mb-2 text-gray-200" />
              <p className="text-sm">لا توجد توقيعات مضافة</p>
            </div>
          ) : (
            <DragDropContext onDragEnd={handleSigDragEnd}>
              <Droppable droppableId="signatures-list">
                {(provided) => (
                  <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-3">
                    {sortedSignatures.map((sig, i) => (
                      <Draggable key={sig.id} draggableId={sig.id} index={i}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            className={`border-2 border-dashed border-teal-300 rounded-lg bg-white overflow-hidden ${snapshot.isDragging ? 'shadow-xl opacity-90' : ''}`}
                          >
                            <div className="flex items-stretch">
                              {/* مقبض السحب */}
                              <div {...provided.dragHandleProps}
                                className="flex items-center justify-center px-2 border-l border-gray-200 bg-gray-50 cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600">
                                <GripVertical className="w-4 h-4" />
                              </div>
                              {/* الرقم */}
                              <div className="flex items-center justify-center p-3 border-l border-gray-200 bg-gray-50 min-w-[40px]">
                                <span className="text-sm font-medium text-gray-600">{i + 1}</span>
                              </div>
                              {/* الصورة */}
                              <div className="flex items-center justify-center p-3 border-l border-gray-200 min-w-[80px]">
                                <img src={sig.signature_image_url} alt="توقيع" className="h-10 max-w-[70px] object-contain" />
                              </div>
                              {/* الاسم */}
                              <div className="flex items-center flex-1 px-3 border-l border-gray-200">
                                <InlineNameEditor value={sig.label} onSave={(name) => saveSignatureName(sig.id, name)} color="teal" />
                              </div>
                              {/* الحالة */}
                              <div className="flex items-center px-3 border-l border-gray-200">
                                <button onClick={() => toggleSignatureActive(sig)}
                                  className={`text-xs px-2 py-1 rounded-full font-medium transition-colors whitespace-nowrap ${sig.is_active ? 'bg-teal-100 text-teal-700 hover:bg-teal-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                                  {sig.is_active ? 'فعال' : 'معطل'}
                                </button>
                              </div>
                              {/* تكبير */}
                              <button onClick={() => setPreviewUrl(sig.signature_image_url)}
                                className="flex items-center justify-center p-3 hover:bg-gray-50 border-l border-gray-200" title="تكبير">
                                <Maximize2 className="w-5 h-5 text-gray-500" />
                              </button>
                              {/* تنزيل */}
                              <a href={sig.signature_image_url} download target="_blank" rel="noreferrer"
                                className="flex items-center justify-center p-3 hover:bg-gray-50 border-l border-gray-200" title="تنزيل">
                                <Download className="w-5 h-5 text-gray-500" />
                              </a>
                              {/* حذف */}
                              <button onClick={() => handleDeleteSignature(sig.id)}
                                className="flex items-center justify-center p-3 hover:bg-red-50" title="حذف">
                                <Trash2 className="w-5 h-5 text-red-500" />
                              </button>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
          )}
        </CardContent>
      </Card>

      {/* الأختام */}
      <Card className="shadow-lg border-none">
        <CardHeader className="border-b bg-gradient-to-r from-purple-50 to-white">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <span className="text-lg">🔖</span>
                الأختام
              </CardTitle>
              <p className="text-sm text-gray-500 mt-1">أختام المستخدم المخزنة في النظام</p>
            </div>
            <label className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium cursor-pointer transition-colors ${uploadingStamp ? 'bg-gray-400' : 'bg-purple-600 hover:bg-purple-700'}`}>
              <Upload className="w-4 h-4" />
              {uploadingStamp ? 'جاري الرفع...' : 'رفع ختم'}
              <input type="file" accept="image/*" className="hidden" onChange={handleUploadStamp} disabled={uploadingStamp} />
            </label>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {loadingStamps ? (
            <p className="text-center text-gray-400 py-4">جاري التحميل...</p>
          ) : sortedStamps.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <span className="text-4xl">🔖</span>
              <p className="text-sm mt-2">لا توجد أختام مضافة</p>
            </div>
          ) : (
            <DragDropContext onDragEnd={handleStampDragEnd}>
              <Droppable droppableId="stamps-list">
                {(provided) => (
                  <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-3">
                    {sortedStamps.map((stamp, i) => (
                      <Draggable key={stamp.id} draggableId={stamp.id} index={i}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            className={`border-2 border-dashed border-purple-300 rounded-lg bg-white overflow-hidden ${snapshot.isDragging ? 'shadow-xl opacity-90' : ''}`}
                          >
                            <div className="flex items-stretch">
                              {/* مقبض السحب */}
                              <div {...provided.dragHandleProps}
                                className="flex items-center justify-center px-2 border-l border-gray-200 bg-gray-50 cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600">
                                <GripVertical className="w-4 h-4" />
                              </div>
                              {/* الرقم */}
                              <div className="flex items-center justify-center p-3 border-l border-gray-200 bg-gray-50 min-w-[40px]">
                                <span className="text-sm font-medium text-gray-600">{i + 1}</span>
                              </div>
                              {/* الصورة */}
                              <div className="flex items-center justify-center p-3 border-l border-gray-200 min-w-[80px]">
                                <img src={stamp.stamp_image_url} alt="ختم" className="h-10 max-w-[70px] object-contain" />
                              </div>
                              {/* الاسم */}
                              <div className="flex items-center flex-1 px-3 border-l border-gray-200">
                                <InlineNameEditor value={stamp.label} onSave={(name) => saveStampName(stamp.id, name)} color="purple" />
                              </div>
                              {/* الحالة */}
                              <div className="flex items-center px-3 border-l border-gray-200">
                                <button onClick={() => toggleStampActive(stamp)}
                                  className={`text-xs px-2 py-1 rounded-full font-medium transition-colors ${stamp.is_active ? 'bg-purple-100 text-purple-700 hover:bg-purple-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                                  {stamp.is_active ? 'فعال' : 'معطل'}
                                </button>
                              </div>
                              {/* تكبير */}
                              <button onClick={() => setPreviewUrl(stamp.stamp_image_url)}
                                className="flex items-center justify-center p-3 hover:bg-gray-50 border-l border-gray-200" title="تكبير">
                                <Maximize2 className="w-5 h-5 text-gray-500" />
                              </button>
                              {/* تنزيل */}
                              <a href={stamp.stamp_image_url} download target="_blank" rel="noreferrer"
                                className="flex items-center justify-center p-3 hover:bg-gray-50 border-l border-gray-200" title="تنزيل">
                                <Download className="w-5 h-5 text-gray-500" />
                              </a>
                              {/* حذف */}
                              <button onClick={() => handleDeleteStamp(stamp.id)}
                                className="flex items-center justify-center p-3 hover:bg-red-50" title="حذف">
                                <Trash2 className="w-5 h-5 text-red-500" />
                              </button>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
          )}
        </CardContent>
      </Card>

      {/* نافذة التكبير */}
      <Dialog open={!!previewUrl} onOpenChange={() => setPreviewUrl(null)}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle>معاينة</DialogTitle>
          </DialogHeader>
          {previewUrl && (
            <div className="flex justify-center items-center bg-gray-50 rounded-lg p-6 min-h-[200px]">
              <img src={previewUrl} alt="معاينة" className="max-w-full max-h-[60vh] object-contain" />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}