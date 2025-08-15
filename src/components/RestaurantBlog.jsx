import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:8080",
  withCredentials: true,
});

export default function RestaurantBlog({ instance, onFormChange, externalResultHtml }) {
  const [form, setForm] = useState({
    keywords: "",
    storeName: "",
    storeAddress: "",
    intro: "",
    storeUrl: "",
    // images: [ [label, keyword, base64], ... ]
    images: [],
  });

  const [thumbSize, setThumbSize] = useState(160);
  const [resultHtml, setResultHtml] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const dropRef = useRef(null);
  const fileInputRef = useRef(null);

  // 부모에 현재 폼 상태 전달 (배치 ZIP용)
  useEffect(() => {
    if (onFormChange) onFormChange(form);
  }, [form, onFormChange]);

  useEffect(() => {
      if (externalResultHtml) setResultHtml(externalResultHtml);
    }, [externalResultHtml]);

  const onChangeField = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  // 파일 -> base64 변환 후 images에 추가
  const readFilesToImages = async (files) => {
    const valid = Array.from(files).filter((f) => f.type.startsWith("image/"));
    const readers = valid.map(
      (file) =>
        new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () =>
            resolve({ base64: reader.result, name: file.name });
          reader.readAsDataURL(file);
        })
    );
    const loaded = await Promise.all(readers);

    setForm((prev) => {
      const start = prev.images.length;
      const appended = loaded.map((img, i) => [
        `이미지 ${start + i + 1}`,
        "",
        img.base64,
      ]);
      return { ...prev, images: [...prev.images, ...appended] };
    });
  };

  // DnD & Paste
  const onDrop = useCallback(
    async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer?.files?.length)
        await readFilesToImages(e.dataTransfer.files);
      dropRef.current?.classList.remove("ring-2", "ring-blue-500");
    },
    []
  );
  const onDragOver = useCallback((e) => {
    e.preventDefault();
    dropRef.current?.classList.add("ring-2", "ring-blue-500");
  }, []);
  const onDragLeave = useCallback((e) => {
    e.preventDefault();
    dropRef.current?.classList.remove("ring-2", "ring-blue-500");
  }, []);
  useEffect(() => {
    const onPaste = async (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files = [];
      for (const it of items) {
        if (it.kind === "file") {
          const f = it.getAsFile();
          if (f && f.type.startsWith("image/")) files.push(f);
        }
      }
      if (files.length) await readFilesToImages(files);
    };
    const node = dropRef.current;
    node?.addEventListener("paste", onPaste);
    return () => node?.removeEventListener("paste", onPaste);
  }, []);

  const setImageKeyword = (idx, keyword) => {
    setForm((prev) => {
      const next = prev.images.map((arr, i) =>
        i === idx ? [arr[0], keyword, arr[2]] : arr
      );
      return { ...prev, images: next };
    });
  };

  const removeImage = (idx) => {
    setForm((prev) => {
      const next = prev.images
        .filter((_, i) => i !== idx)
        .map((arr, i2) => [`이미지 ${i2 + 1}`, arr[1], arr[2]]);
      return { ...prev, images: next };
    });
  };

  const openFilePicker = () => fileInputRef.current?.click();

  // 글 생성 (HTML 반환)
  const submit = async () => {
    setErr("");
    setResultHtml("");
    try {
      setLoading(true);
      const { data } = await api.post("/api/blog/review", form);
      setResultHtml(data);
    } catch (e) {
      console.error(e);
      setErr(
        e.response?.data
          ? `요청 실패: ${e.response.status} ${e.response.statusText}\n${e.response.data}`
          : `요청 실패: ${e.message}`
      );
    } finally {
      setLoading(false);
    }
  };

  // DOCX 다운로드 (단일)
  const downloadDocx = async () => {
    setErr("");
    try {
      const res = await api.post("/api/blog/review/docx", form, {
        responseType: "blob",
      });
      const blob = new Blob([res.data], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${form.storeName || "blog"}.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
      setErr(e.message || "DOCX 다운로드 실패");
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-8 border rounded mb-10">
      <h1 className="text-3xl font-extrabold mb-6">
        맛집 블로그 글 생성기{instance ? ` #${instance}` : ""}
      </h1>

      {/* 기본 정보 */}
      <div className="grid grid-cols-5 gap-3 mb-4">
        <input
          className="border p-2 col-span-2"
          name="keywords"
          placeholder="키워드 (예: 매콤한 쭈꾸미, 불향, 치즈)"
          value={form.keywords}
          onChange={onChangeField}
        />
        <input
          className="border p-2 col-span-1"
          name="storeName"
          placeholder="가게명/제목"
          value={form.storeName}
          onChange={onChangeField}
        />
        <input
          className="border p-2 col-span-2"
          name="storeAddress"
          placeholder="주소"
          value={form.storeAddress}
          onChange={onChangeField}
        />
        <textarea
          className="border p-2 col-span-4"
          rows={2}
          name="intro"
          placeholder="가게 소개"
          value={form.intro}
          onChange={onChangeField}
        />
        <input
          className="border p-2 col-span-1"
          name="storeUrl"
          placeholder="가게 URL"
          value={form.storeUrl}
          onChange={onChangeField}
        />
      </div>

      {/* 업로드 영역 */}
      <div
        ref={dropRef}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        tabIndex={0}
        className="border-2 border-dashed rounded-md p-6 mb-4 bg-gray-50 focus:outline-none"
        title="이미지 파일을 끌어다 놓거나, 클릭해서 선택하거나, 여기서 Ctrl+V로 붙여넣기 하세요."
        onClick={openFilePicker}
      >
        <p className="text-center text-gray-600">
          이미지 파일을 <b>드래그앤드롭</b> / <b>클릭 선택</b> / <b>Ctrl+V</b>로 붙여넣기
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => e.target.files && readFilesToImages(e.target.files)}
        />
      </div>

      {/* 썸네일 크기 */}
      <div className="flex items-center gap-3 mb-4">
        <label className="text-sm text-gray-600">
          썸네일 크기: {thumbSize}px
        </label>
        <input
          type="range"
          min="100"
          max="320"
          step="10"
          value={thumbSize}
          onChange={(e) => setThumbSize(parseInt(e.target.value, 10))}
        />
      </div>

      {/* 미리보기 + 키워드 */}
      {form.images.length > 0 && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          {form.images.map((img, idx) => (
            <div key={idx} className="border rounded p-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold">{img[0]}</span>
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  className="text-xs text-red-600 hover:underline"
                >
                  삭제
                </button>
              </div>
              <div
                style={{
                  width: `${thumbSize}px`,
                  height: `${thumbSize}px`,
                  overflow: "hidden",
                  borderRadius: 8,
                  border: "1px solid #e5e7eb",
                  margin: "0 auto 8px",
                }}
              >
                <img
                  src={img[2]}
                  alt={`preview-${idx}`}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div>
              <input
                className="border p-2 w-full"
                placeholder="이 이미지에 대한 키워드/설명"
                value={img[1]}
                onChange={(e) => setImageKeyword(idx, e.target.value)}
              />
            </div>
          ))}
        </div>
      )}

      {/* 액션 버튼 */}
      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={loading}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          {loading ? "생성 중..." : "블로그 글 생성"}
        </button>

        <button
          onClick={downloadDocx}
          disabled={loading}
          className="bg-emerald-600 text-white px-4 py-2 rounded hover:bg-emerald-700"
        >
          DOCX 다운로드
        </button>
      </div>

      {err && (
        <pre className="mt-4 p-3 bg-red-50 text-red-700 border border-red-200 rounded whitespace-pre-wrap">
          {err}
        </pre>
      )}

      {/* 결과 HTML 렌더링 → 링크 클릭 가능 */}
      {resultHtml && (
        <div
          className="mt-6 p-4 border rounded bg-white prose max-w-none"
          dangerouslySetInnerHTML={{ __html: resultHtml }}
        />
      )}
    </div>
  );
}
