import React, { useState } from "react";
import axios from "axios";
import RestaurantBlog from "./RestaurantBlog";

const api = axios.create({
  baseURL: "http://localhost:8080",
  withCredentials: true,
});

export default function BlogBatch() {
  const [countInput, setCountInput] = useState(1);
  const [instances, setInstances] = useState([1]);
  const [forms, setForms] = useState({});         // { 1: BlogModel, 2: BlogModel, ... }
  const [batchLoading, setBatchLoading] = useState(false);
  const [results, setResults] = useState({});     // { 1: html, 2: html, ... }

  const buildForms = () => {
    const n = Math.max(1, Math.min(10, parseInt(countInput || "1", 10)));
    setInstances(Array.from({ length: n }, (_, i) => i + 1));
    setForms({});
    setResults({});
  };

  const addOne = () => setInstances((prev) => [...prev, prev.length + 1]);
  const removeLast = () =>
    setInstances((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));

  const handleChildFormChange = (id) => (form) => {
    setForms((prev) => ({ ...prev, [id]: form }));
  };

  const generateAll = async () => {
    try {
      setBatchLoading(true);
      // 인스턴스 순서 보장
      const payload = instances.map((id) => forms[id]).filter(Boolean);
      if (payload.length !== instances.length) {
        alert("모든 폼을 한 번씩 입력해 주세요(가게명 등).");
        return;
      }
      const { data } = await api.post("/api/blog/review/batch", payload); // List<String> (HTML)
      // data 길이 == instances 길이 가정
      const map = {};
      instances.forEach((id, idx) => { map[id] = data[idx]; });
      setResults(map);
    } catch (e) {
      console.error(e);
      alert(e.message || "전체 글 생성 실패");
    } finally {
      setBatchLoading(false);
    }
  };

  // ZIP 다운로드(기존)
  const downloadZip = async () => {
    try {
      const payload = instances.map((id) => forms[id]).filter(Boolean);
      if (payload.length === 0) {
        alert("다운로드할 데이터가 없습니다. 먼저 폼을 입력해 주세요.");
        return;
      }
      const res = await api.post("/api/blog/review/zip", payload, {
        responseType: "blob",
      });
      const blob = new Blob([res.data], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "blog_posts.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
      alert(e.message || "ZIP 다운로드 실패");
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex items-end gap-2 mb-6">
        <div>
          <label className="block text-sm text-gray-600 mb-1">몇 개 만들까요? (1~10)</label>
          <input
            type="number"
            min={1}
            max={10}
            value={countInput}
            onChange={(e) => setCountInput(e.target.value)}
            className="border p-2 w-40"
            placeholder="예: 3"
          />
        </div>
        <button
          onClick={buildForms}
          className="h-10 px-4 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          생성기 만들기
        </button>

        <div className="ml-auto flex gap-2">
          <button
            onClick={addOne}
            className="h-10 px-3 bg-emerald-600 text-white rounded hover:bg-emerald-700"
            title="하나 더 추가"
          >
            +1
          </button>
          <button
            onClick={removeLast}
            className="h-10 px-3 bg-red-600 text-white rounded hover:bg-red-700"
            title="마지막 하나 제거"
          >
            -1
          </button>
          {/*  전체 글 생성 버튼 */}
          <button
            onClick={generateAll}
            className="h-10 px-4 bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:opacity-60"
            disabled={batchLoading}
            title="모든 폼을 한 번에 글 생성"
          >
            {batchLoading ? "전체 생성 중..." : "전체 글 생성"}
          </button>
          {/* ZIP 일괄 다운로드 */}
          <button
            onClick={downloadZip}
            className="h-10 px-4 bg-purple-600 text-white rounded hover:bg-purple-700"
            title="모든 글을 DOCX로 만들고 ZIP으로 묶어 다운로드"
          >
            ZIP 일괄 다운로드
          </button>
        </div>
      </div>

      {instances.map((n) => (
        <RestaurantBlog
          key={n}
          instance={n}
          onFormChange={handleChildFormChange(n)}
          externalResultHtml={results[n]}
        />
      ))}
    </div>
  );
}
