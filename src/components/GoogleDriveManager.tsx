import React, { useEffect, useState } from "react";
import {
  FolderOpen,
  UploadCloud,
  Trash2,
  ExternalLink,
  RefreshCw,
  LogOut,
  FileJson,
  AlertTriangle,
} from "lucide-react";
import { User } from "firebase/auth";
import {
  initAuth,
  googleSignIn,
  getAccessToken,
  logout,
} from "../services/googleDriveAuth";
import { VideoProject, ScheduledPost } from "../types";

interface GoogleDriveManagerProps {
  projects: VideoProject[];
  posts: ScheduledPost[];
  onNotify: (msg: string) => void;
}

interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  size?: string;
}

export const GoogleDriveManager: React.FC<GoogleDriveManagerProps> = ({
  projects,
  posts,
  onNotify,
}) => {
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Destructive Confirmation Modal State (Mandatory per workspace-integration skill)
  const [confirmDeleteFile, setConfirmDeleteFile] = useState<DriveFileItem | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const unsubscribe = initAuth(
      (u) => {
        setUser(u);
        setNeedsAuth(false);
        fetchDriveFiles();
      },
      () => {
        setUser(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const fetchDriveFiles = async () => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    setIsLoadingFiles(true);
    try {
      const res = await fetch(
        "https://www.googleapis.com/drive/v3/files?pageSize=20&fields=files(id,name,mimeType,modifiedTime,webViewLink,size)&orderBy=modifiedTime desc",
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.status === 401) {
        setNeedsAuth(true);
        return;
      }
      const data = await res.json();
      setFiles(data.files || []);
    } catch (err: any) {
      onNotify(`ดึงรายการไฟล์ Google Drive ไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsLoadingFiles(false);
    }
  };

  const handleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setNeedsAuth(false);
        onNotify(`เชื่อมต่อ Google Drive สำเร็จ (${result.user.email})`);
        await fetchDriveFiles();
      }
    } catch (err: any) {
      onNotify(`เข้าสู่ระบบไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setFiles([]);
    setNeedsAuth(true);
    onNotify("ออกจากระบบ Google Drive เรียบร้อยแล้ว");
  };

  const handleExportProjectToDrive = async (project: VideoProject) => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    setIsUploading(true);
    try {
      const fileName = `Paktakra_Script_${project.id}_${(
        project.product_name || "Project"
      ).slice(0, 24)}.json`;

      const fileContent = JSON.stringify(
        {
          exported_at: new Date().toISOString(),
          platform: "Paktakra Engine 3.0",
          project,
          scheduled_posts: posts.filter((p) => p.project_id === project.id),
        },
        null,
        2
      );

      const metadata = {
        name: fileName,
        mimeType: "application/json",
      };

      const form = new FormData();
      form.append(
        "metadata",
        new Blob([JSON.stringify(metadata)], { type: "application/json" })
      );
      form.append(
        "file",
        new Blob([fileContent], { type: "application/json" })
      );

      const res = await fetch(
        "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: form,
        }
      );

      if (!res.ok) {
        throw new Error(`Upload error ${res.status}`);
      }

      const created = await res.json();
      onNotify(`บันทึกสคริปต์ "${created.name}" ไปยัง Google Drive สำเร็จ!`);
      await fetchDriveFiles();
    } catch (err: any) {
      onNotify(`อัปโหลดไปยัง Google Drive ไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  // Confirmed Destructive Operation
  const handleConfirmDelete = async () => {
    if (!confirmDeleteFile) return;
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    setIsDeleting(true);
    try {
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${confirmDeleteFile.id}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok && res.status !== 204) {
        throw new Error(`Delete failed with status ${res.status}`);
      }
      onNotify(`ลบไฟล์ "${confirmDeleteFile.name}" ออกจาก Google Drive เรียบร้อยแล้ว`);
      setConfirmDeleteFile(null);
      await fetchDriveFiles();
    } catch (err: any) {
      onNotify(`ลบไฟล์ไม่สำเร็จ: ${err.message}`);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Destructive Operation Confirmation Dialog Modal */}
      {confirmDeleteFile && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#11131C] border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-400 mb-3">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h4 className="text-base font-bold text-white">
                ยืนยันการลบไฟล์จาก Google Drive?
              </h4>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed mb-6">
              คุณต้องการลบไฟล์{" "}
              <span className="font-semibold text-white">
                &ldquo;{confirmDeleteFile.name}&rdquo;
              </span>{" "}
              ออกจากบัญชี Google Drive ของคุณอย่างถาวรใช่หรือไม่? การดำเนินการนี้ไม่สามารถย้อนกลับได้
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteFile(null)}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                ยกเลิก (Cancel)
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                {isDeleting ? "กำลังลบไฟล์..." : "ยืนยันการลบ (Delete)"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header & Auth Card */}
      <div className="bg-[#11131C] border border-slate-800/90 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-sky-400" />
              <span>Google Drive Workspace Sync</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              สำรองข้อมูลสคริปต์วิดีโอปักตะกร้า บทพากย์ไทย และจัดการไฟล์ใน Google Drive ของคุณโดยตรง
            </p>
          </div>

          {needsAuth ? (
            <button
              type="button"
              onClick={handleLogin}
              disabled={isLoggingIn}
              className="gsi-material-button bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs px-4 py-2.5 rounded-xl flex items-center gap-2.5 shadow transition-colors cursor-pointer"
            >
              <div className="w-4 h-4 shrink-0">
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  className="w-full h-full block"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
              </div>
              <span>
                {isLoggingIn ? "กำลังเข้าสู่ระบบ..." : "Sign in with Google"}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-300 font-mono-tabular">
                {user?.email}
              </span>
              <button
                type="button"
                onClick={fetchDriveFiles}
                disabled={isLoadingFiles}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoadingFiles ? "animate-spin" : ""}`}
                />
                <span>รีเฟรช</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-800 text-xs text-rose-300 flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>

        {/* Export VideoProject Scripts to Google Drive */}
        {!needsAuth && (
          <div className="mt-6 pt-6 border-t border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-3">
              <h4 className="text-xs font-semibold text-slate-400">
                อัปโหลดสคริปต์ VideoProject ไปเก็บไว้ใน Google Drive
              </h4>
              <div className="space-y-2">
                {projects.slice(0, 4).map((proj) => (
                  <div
                    key={proj.id}
                    className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white truncate">
                        {proj.product_name}
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono-tabular">
                        {proj.id} · {proj.price}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => handleExportProjectToDrive(proj)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Backup ลง Drive</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Drive File Browser */}
            <div className="lg:col-span-7">
              <h4 className="text-xs font-semibold text-slate-400 mb-3">
                ไฟล์ล่าสุดใน Google Drive ของคุณ ({files.length} รายการ)
              </h4>
              <div className="overflow-x-auto border border-slate-800 rounded-xl max-h-72">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950 text-slate-400">
                      <th className="py-2.5 px-3 font-medium">ชื่อไฟล์</th>
                      <th className="py-2.5 px-3 font-medium">ประเภท</th>
                      <th className="py-2.5 px-3 font-medium text-right">การจัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {files.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3}
                          className="py-8 text-center text-slate-500"
                        >
                          {isLoadingFiles
                            ? "กำลังโหลดไฟล์จาก Google Drive..."
                            : "ไม่พบไฟล์ใน Google Drive"}
                        </td>
                      </tr>
                    ) : (
                      files.map((f) => (
                        <tr key={f.id} className="hover:bg-slate-900/40">
                          <td className="py-2.5 px-3 text-white font-medium flex items-center gap-2 truncate max-w-[240px]">
                            <FileJson className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                            <span className="truncate">{f.name}</span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-400 font-mono-tabular truncate max-w-[140px]">
                            {f.mimeType.replace("application/vnd.google-apps.", "")}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              {f.webViewLink && (
                                <a
                                  href={f.webViewLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-sky-400 hover:underline inline-flex items-center gap-1"
                                >
                                  <span>เปิด</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteFile(f)}
                                className="p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                                title="ลบไฟล์"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
