
import { useState, useEffect, useRef } from "react";
import Service from "../../api/Service";

import RichTextEditor from "../fields/RichTextEditor";
import MultipleFileUpload from "../fields/MultipleFileUpload";
import RenderFiles from "../common/RenderFiles";
import { toast } from "react-toastify";
import { createPortal } from "react-dom";
import { getBaseURL } from "../../api/backendConfig";

const getPublicProposalPageUrl = (token) => {
  try {
    const publicAppUrl = import.meta.env.VITE_PUBLIC_APP_URL?.trim();
    const currentUrl = publicAppUrl || window.location.href;
    const url = new URL(currentUrl);
    if (url.protocol === "file:") return "";
    url.hash = `/public/proposals/${encodeURIComponent(token)}`;
    return url.toString();
  } catch (error) {
    console.error("Could not build the public proposal page URL:", error);
    return "";
  }
};

const getProposalShareUrl = (link) => {
  const linkDataCandidates = [link, link?.data, link?.data?.data];
  const token = linkDataCandidates
    .map((linkData) => linkData?.token || linkData?.shareToken)
    .find(Boolean);
  if (token) {
    const publicPageUrl = getPublicProposalPageUrl(token);
    if (publicPageUrl) return publicPageUrl;
  }

  const normalizeShareUrl = (value) => {
    const url = String(value || "").trim();
    const apiBaseUrl = getBaseURL();
    if (!url || !apiBaseUrl) return url;

    const apiBase = new URL(apiBaseUrl);
    if (/^https?:\/\//i.test(url)) {
      const parsedUrl = new URL(url);
      if (["localhost", "127.0.0.1"].includes(parsedUrl.hostname)) {
        parsedUrl.protocol = apiBase.protocol;
        parsedUrl.host = apiBase.host;
      }
      return parsedUrl.toString();
    }

    if (url.startsWith("//")) return `${apiBase.protocol}${url}`;

    const path = url.match(/^[^/]+:\d+(\/.*)$/)?.[1] || url;
    return `${apiBase.origin}/${path.replace(/^\/+/, "")}`;
  };

  for (const linkData of linkDataCandidates) {
    const url =
      linkData?.shareUrl ||
      linkData?.publicUrl ||
      linkData?.previewUrl ||
      linkData?.url ||
      linkData?.link;
    if (typeof url === "string" && url.trim()) return normalizeShareUrl(url);
  }

  if (token) {
    return "";
  }

  return "";
};

const getProposalLinks = (response) => {
  const links = Array.isArray(response)
    ? response
    : response?.data?.proposalLinks ||
      response?.proposalLinks ||
      response?.data?.links ||
      response?.links ||
      response?.data ||
      [];
  return Array.isArray(links) ? links : [];
};

const findExistingProposalLink = (response, responseId, fileId, recipientId, recipientEmail) =>
  getProposalLinks(response).find((link) => {
    const linkResponseId = link.rfqResponseId || link.responseId || link.rfqResponse?.id;
    const linkFileId = link.proposalFileId || link.fileId || link.proposalFile?.id;
    const expiresAt = link.expiresAt ? new Date(link.expiresAt).getTime() : Infinity;
    const recipients = Array.isArray(link.recipients) ? link.recipients : [];
    const recipientMatches =
      !recipientId ||
      recipients.length === 0 ||
      recipients.some(
        (recipient) =>
          String(recipient.userId || recipient.id || "") === String(recipientId) ||
          String(recipient.email || "").toLowerCase() === String(recipientEmail || "").toLowerCase()
      );

    return (
      String(linkResponseId || "") === String(responseId) &&
      String(linkFileId || "") === String(fileId) &&
      expiresAt > Date.now() &&
      link.isActive !== false &&
      !link.revokedAt &&
      recipientMatches
    );
  });

const copyToClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.setAttribute("readonly", "");
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    document.body.appendChild(textArea);
    try {
      textArea.focus();
      textArea.select();
      const copied = document.execCommand("copy");
      if (!copied) {
        throw new Error("Clipboard copy was not successful.");
      }
    } finally {
      textArea.remove();
    }
  }
};

const ResponseDetailsModal = ({
  response: initialResponse,
  onClose,
  onSuccess
}) => {
  console.log(initialResponse);
  const [replyMode, setReplyMode] = useState(false);
  const [replyTargetId, setReplyTargetId] = useState(null);
  const [replyMessage, setReplyMessage] = useState("");
  const [replyStatus, setReplyStatus] = useState("PENDING");
  const [replyType, setReplyType] = useState("");
  const [replyFiles, setReplyFiles] = useState([]);
  const [rfqDetails, setRfqDetails] = useState(null);
  const [localResponse, setLocalResponse] = useState(initialResponse);
  const [proposalShare, setProposalShare] = useState(null);
  const [generatedProposalLink, setGeneratedProposalLink] = useState("");
  const isCheckingProposalLink = useRef(false);
  const [fabricatorPocs, setFabricatorPocs] = useState([]);
  const [selectedPocId, setSelectedPocId] = useState("");
  const [isLoadingPocs, setIsLoadingPocs] = useState(false);
  const [proposalExpiresAt, setProposalExpiresAt] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    return date.toISOString().slice(0, 16);
  });
  const [isCreatingProposalLink, setIsCreatingProposalLink] = useState(false);
  
  const [expandedThreads, setExpandedThreads] = useState({});
  const [history, setHistory] = useState([initialResponse.id]);
  const currentResponseId = history[history.length - 1];

  const fetchResponseDetails = async (idToFetch) => {
    try {
      const res = await Service.getRFQResponseById(idToFetch);
      let data = res?.data || res;
      if (Array.isArray(data)) {
        data = data[0];
      }
      if (data) {
        setLocalResponse(data);
      }
    } catch (err) {
      console.error("Error fetching fresh response details:", err);
    }
  };

  useEffect(() => {
    if (currentResponseId) {
      fetchResponseDetails(currentResponseId);
    }
  }, [currentResponseId]);

  const handleBack = () => {
    if (history.length > 1) {
      setHistory((prev) => prev.slice(0, -1));
    }
  };

  const handleViewThread = (childId) => {
    setHistory((prev) => [...prev, childId]);
  };

  useEffect(() => {
    const fetchRfq = async () => {
      try {
        const res = await Service.GetRFQbyId(initialResponse.rfqId);
        if (res?.data) {
          setRfqDetails(res.data);
        }
      } catch (err) {
        console.error("Error fetching RFQ in response modal reply:", err);
      }
    };
    if (localResponse?.rfqId) {
      fetchRfq();
    }
  }, [localResponse?.rfqId]);

  const fabricatorId = rfqDetails?.fabricatorId || rfqDetails?.fabricator?.id || rfqDetails?.fabricator?._id ||
    rfqDetails?.sender?.fabricatorId || rfqDetails?.sender?.fabricator?.id || rfqDetails?.sender?.fabricator?._id;

  useEffect(() => {
    if (!proposalShare || !fabricatorId) return;
    let cancelled = false;
    const fetchPocs = async () => {
      setIsLoadingPocs(true);
      try {
        const response = await Service.GetFabricatorPOC(fabricatorId);
        const list = Array.isArray(response)
          ? response
          : response?.data?.pointOfContact || response?.pointOfContact || response?.data || response?.pocs || [];
        if (!cancelled) setFabricatorPocs(Array.isArray(list) ? list : []);
      } catch (error) {
        console.error("Failed to fetch fabricator POCs:", error);
        if (!cancelled) setFabricatorPocs([]);
      } finally {
        if (!cancelled) setIsLoadingPocs(false);
      }
    };
    fetchPocs();
    return () => { cancelled = true; };
  }, [proposalShare, fabricatorId]);

  const userRole = sessionStorage.getItem("userRole")?.toLowerCase() || "";
  const showWbtStatusRoles = ["staff", "admin", "project_manager", "deputy_manager", "dept_manager", "operation_executive"];
  const getStatusToShow = (item) => {
    const s = showWbtStatusRoles.includes(userRole) ? (item.wbtStatus || item.status) : item.status;
    return s || "UNKNOWN";
  };

  const handleReplySubmit = async () => {
    if (!replyMessage.trim()) return;

    const formData = new FormData();
    formData.append("description", replyMessage);
    formData.append("parentResponseId", replyTargetId || localResponse.id);
    formData.append("rfqId", localResponse.rfqId);
    formData.append("userId", sessionStorage.getItem("userId") || "");
    formData.append("status", replyStatus);
    formData.append("wbtStatus", replyStatus);
    formData.append("type", replyType);

    // Attach files
    replyFiles.forEach((file) => formData.append("files", file));

    try {
      const fabricatorName = rfqDetails?.fabricator?.fabName || rfqDetails?.sender?.fabricator?.fabName || rfqDetails?.fabricatorName || "";
      const rfqProjectName = rfqDetails?.projectName || "";
      await Service.addResponse(formData, localResponse.rfqId, fabricatorName, rfqProjectName);

      if (replyStatus === "APPROVED") {
        try {
          const payload = {
            wbtStatus: "AWARDED",
            reason: "RFQ Approved/Awarded via Response Details Reply",
          };
          await Service.UpdateRFQById(localResponse.rfqId, payload, fabricatorName, rfqProjectName);
        } catch (approveErr) {
          console.error("Failed to auto-update RFQ status to AWARDED:", approveErr);
        }
      }

      setReplyMode(false);
      setReplyTargetId(null);
      setReplyMessage("");
      setReplyFiles([]);
      setReplyStatus("PENDING");
      setReplyType("");
      if (currentResponseId) {
        await fetchResponseDetails(currentResponseId);
      }
      window.dispatchEvent(new Event("dashboard-refresh"));
      window.dispatchEvent(new Event("rfq-updated"));
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error("Reply failed:", err);
    }
  };

  const handleCreateProposalLink = async (event) => {
    event.preventDefault();
    if (!proposalShare) return;
    const selectedPoc = fabricatorPocs.find((poc) => String(poc.id || poc._id || poc.userId) === selectedPocId);
    if (!selectedPoc) {
      toast.error("Select a fabricator point of contact.");
      return;
    }
    const recipientName = [selectedPoc.firstName, selectedPoc.middleName, selectedPoc.lastName].filter(Boolean).join(" ").trim();
    const recipientEmail = selectedPoc.email || selectedPoc.user?.email;
    const recipientUserId = selectedPoc.userId || selectedPoc.id || selectedPoc._id;
    if (!recipientName || !recipientEmail || !recipientUserId) {
      toast.error("The selected POC is missing required contact details.");
      return;
    }

    setIsCreatingProposalLink(true);
    try {
      const linksResponse = await Service.getProposalLinks(localResponse.rfqId);
      const existingLink = findExistingProposalLink(
        linksResponse,
        proposalShare.responseId,
        proposalShare.file.id,
        recipientUserId,
        recipientEmail
      );
      if (existingLink) {
        const existingUrl = getProposalShareUrl(existingLink);
        if (existingUrl) {
          setGeneratedProposalLink(existingUrl);
          toast.info("Existing proposal link is ready to copy.");
          return;
        }
        toast.warning("The existing link has no usable URL. Creating a replacement link.");
      }

      const result = await Service.createProposalLink(localResponse.rfqId, {
        rfqResponseId: proposalShare.responseId,
        proposalFileId: proposalShare.file.id,
        expiresAt: new Date(proposalExpiresAt).toISOString(),
        recipients: [{
          name: recipientName,
          email: recipientEmail,
          designation: selectedPoc.designation || selectedPoc.user?.designation || "",
          userId: recipientUserId
        }]
      });
      const shareUrl = getProposalShareUrl(result);
      if (!shareUrl) {
        toast.error("Proposal link was created, but the response did not include a share URL.");
        return;
      }
      setGeneratedProposalLink(shareUrl);
      toast.success("Proposal link created. Copy it using the button below.");
    } catch (error) {
      console.error("Could not create proposal share link:", error);
      toast.error("Could not create proposal share link.");
    } finally {
      setIsCreatingProposalLink(false);
    }
  };

  const handleCopyProposalLink = async () => {
    try {
      await copyToClipboard(generatedProposalLink);
      toast.success("Proposal link copied to clipboard.");
    } catch (error) {
      console.error("Could not copy proposal share link:", error);
      toast.error("Could not copy the proposal link. Select and copy it manually.");
    }
  };

  const openProposalShare = async (response, file) => {
    if (isCheckingProposalLink.current) return;
    isCheckingProposalLink.current = true;
    const shareRequest = { responseId: response.id, file };
    setGeneratedProposalLink("");
    setSelectedPocId("");
    setFabricatorPocs([]);

    try {
      const linksResponse = await Service.getProposalLinks(localResponse.rfqId);
      const existingLink = findExistingProposalLink(
        linksResponse,
        shareRequest.responseId,
        file.id
      );
      if (existingLink) {
        const existingUrl = getProposalShareUrl(existingLink);
        if (existingUrl) {
          try {
            await copyToClipboard(existingUrl);
            toast.success("Existing proposal link copied to clipboard.");
            return;
          } catch (error) {
            console.error("Could not copy existing proposal link:", error);
            setGeneratedProposalLink(existingUrl);
            setProposalShare(shareRequest);
            toast.error("Could not copy the existing link. It is shown so you can copy it manually.");
            return;
          }
        }
        toast.info("An existing link has no usable URL. Generate a replacement link.");
      }
    } catch (error) {
      console.error("Could not check existing proposal links:", error);
      toast.error("Could not check for an existing link. You can still create one.");
    } finally {
      isCheckingProposalLink.current = false;
    }

    setProposalShare(shareRequest);
  };

  const getInitials = (firstName, lastName, username) => {
    if (firstName && lastName) return `${firstName[0]}${lastName[0]}`.toUpperCase();
    if (firstName) return firstName.substring(0, 2).toUpperCase();
    if (username) return username.substring(0, 2).toUpperCase();
    return "NA";
  };

  const renderThread = (res) => {
    return (
      <div className="space-y-6">
        {res.childResponses?.map((child) => (
          <div key={child.id} className="flex flex-col gap-4">
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center shrink-0 mt-1">
                <span className="text-xs font-bold text-gray-700">
                  {getInitials(child.user?.firstName, child.user?.lastName, child.user?.username)}
                </span>
              </div>
              <div className="flex-1 border border-gray-200 bg-white flex flex-col">
                <div className="bg-gray-50/50 px-4 py-3 border-b border-gray-100 flex justify-between items-center">
                  <span className="text-xs font-bold text-black uppercase">
                    {child.user?.firstName ? `${child.user?.firstName} ${child.user?.lastName}` : child.user?.username || "Team Member"}
                  </span>
                  <div className="flex items-center gap-2">
                    {child.type && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded border border-black bg-yellow-100 text-black">
                        {child.type}
                      </span>
                    )}
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border border-black ${getStatusToShow(child) === "APPROVED" ? "bg-green-100 text-black" : getStatusToShow(child) === "REJECTED" ? "bg-red-100 text-black" : "bg-blue-100 text-black"}`}>
                      {getStatusToShow(child)}
                    </span>
                    <span className="text-gray-400 text-[10px] flex items-center gap-1 font-semibold uppercase tracking-wider">
                      📅 {new Date(child.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
                {child.subject && (
                  <div className="px-4 pt-3 pb-1">
                    <span className="text-[10px] font-bold text-black block uppercase mb-0.5">Subject:</span>
                    <p className="text-sm font-bold text-black uppercase">{child.subject}</p>
                  </div>
                )}
                <div className="p-4 flex-1">
                  <div
                    className="prose prose-sm max-w-none text-gray-700 font-medium uppercase"
                    dangerouslySetInnerHTML={{ __html: child.description }}
                  />
                </div>
                {child.files?.length > 0 && (
                  <div className="px-4 pb-4">
                    <div className="border border-green-100/50 p-4">
                      <span className="text-xs font-bold text-black uppercase tracking-widest block mb-3">
                        Attachments
                      </span>
                      <RenderFiles
                        files={child.files}
                        table="rfqResponse"
                        parentId={child.id}
                        onShareFile={(_, file) => openProposalShare(child, file)}
                      />
                    </div>
                  </div>
                )}
                {["client", "client_admin", "admin", "operation_executive", "dept_manager", "deputy_manager", "project_manager", "estimation_head"].includes(userRole) && (
                  <div className="bg-white border-t border-gray-100 p-2 flex justify-end gap-2">
                    {child.childResponses?.length > 0 && (
                      <button
                        onClick={() => setExpandedThreads(prev => ({ ...prev, [child.id]: !prev[child.id] }))}
                        className="px-4 py-1.5 bg-[#e2f1f8] text-black border border-black/80 font-bold text-[10px] uppercase tracking-widest hover:bg-[#c9e4f5]"
                      >
                        {expandedThreads[child.id] ? "HIDE THREAD" : `VIEW THREAD (${child.childResponses.length})`}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setReplyTargetId(child.id);
                        setReplyMode(true);
                      }}
                      className="px-4 py-1.5 bg-[#dbe8d3] text-black border border-black/80 font-bold text-[10px] uppercase tracking-widest hover:bg-[#c9d8c0]"
                    >
                      REPLY
                    </button>
                  </div>
                )}
              </div>
            </div>
            {child.childResponses?.length > 0 && expandedThreads[child.id] && (
              <div className="ml-12 border-l-2 border-gray-100 pl-4 animate-in slide-in-from-top-2 duration-200">
                {renderThread(child)}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <>
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[10002] p-4">
      <div className="bg-white shadow-2xl rounded-2xl border border-black w-[95%] max-w-7xl relative overflow-hidden flex flex-col max-h-[95vh] animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="px-6 py-5 flex justify-between items-center bg-[#fcfdfc] border-b border-black/10 shrink-0">
          <div className="flex items-center gap-3">
            {history.length > 1 && (
              <button
                onClick={() => {
                  if (history.length > 1) {
                    setHistory((prev) => prev.slice(0, -1));
                  }
                }}
                className="px-3 py-1.5 bg-gray-100 text-black border border-black/20 font-bold text-xs uppercase tracking-tight hover:bg-gray-200"
              >
                Back
              </button>
            )}
            <h2 className="text-xl sm:text-2xl font-black text-black uppercase tracking-tight">
              RESPONSE DETAILS
            </h2>
          </div>
          <button
            onClick={onClose}
            className="px-6 py-1.5 bg-white text-black border border-red-600 font-bold text-xs sm:text-sm uppercase tracking-tight hover:bg-red-50"
          >
            CLOSE
          </button>
        </div>

        {/* Inner Scrolling Body */}
        <div className="overflow-y-auto flex-1 p-6 custom-scrollbar space-y-6">
          {/* Message & Meta Header */}
          <div className="space-y-2">
            <div className="flex justify-between items-center border-b border-black pb-1">
              <div className="flex items-center gap-2">
                <p className="text-xs text-black font-bold uppercase">Main Message</p>
                <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border border-black ${getStatusToShow(localResponse) === "APPROVED" ? "bg-green-100 text-black" :
                  getStatusToShow(localResponse) === "REJECTED" ? "bg-red-100 text-black" : "bg-blue-100 text-black"
                  }`}>
                  {getStatusToShow(localResponse)}
                </span>
                {(localResponse.type || localResponse.Type) && (
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded border border-black bg-yellow-100 text-black">
                    {localResponse.type || localResponse.Type}
                  </span>
                )}
              </div>
              <span className="text-xs font-bold text-black uppercase border border-black px-2 py-0.5 rounded bg-white">
                {localResponse.user ? `${localResponse.user.firstName || ""} ${localResponse.user.lastName || ""}`.trim() : "Sender"}
              </span>
            </div>

            {/* Subject Display */}
            {localResponse.subject && (
              <div className="py-1">
                <span className="text-[10px] font-bold text-black block uppercase mb-0.5">Subject:</span>
                <p className="text-sm font-bold text-black uppercase">{localResponse.subject}</p>
              </div>
            )}

            {/* Main Message Content */}
            <style>{`
              .response-proposal-preview .proposal-doc-wrapper {
                min-width: max-content;
                margin: 0 auto;
              }
              .response-proposal-preview .proposal-page {
                max-width: none !important;
                min-height: 297mm !important;
                height: auto !important;
                overflow: visible !important;
                flex-shrink: 0;
              }
            `}</style>
            <div
              className={`response-proposal-preview text-black py-2 font-medium overflow-x-auto ${
                String(localResponse.description || "").includes("proposal-doc-wrapper")
                  ? ""
                  : "prose prose-sm max-w-none"
              }`}
              dangerouslySetInnerHTML={{ __html: localResponse.description }}
            />
          </div>

          {/* Additional Tonnage & Page Numbers Fields */}
          {(localResponse.totalTonnageWithConnection || localResponse.totalTonnageWithoutConnection || localResponse.PageNumbers || localResponse.pageNumbers) ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-black pt-4">
              <div className="space-y-0.5">
                <p className="text-[10px] text-black font-bold uppercase">Tonnage (With Conn)</p>
                <p className="text-sm font-bold text-black uppercase">{localResponse.totalTonnageWithConnection || "—"}</p>
              </div>
              <div className="space-y-0.5 border-l border-black pl-4">
                <p className="text-[10px] text-black font-bold uppercase">Tonnage (W/O Conn)</p>
                <p className="text-sm font-bold text-black uppercase">{localResponse.totalTonnageWithoutConnection || "—"}</p>
              </div>
              <div className="space-y-0.5 border-l border-black pl-4">
                <p className="text-[10px] text-black font-bold uppercase">Page Numbers</p>
                <div className="prose prose-sm max-w-none text-sm font-bold text-black uppercase" dangerouslySetInnerHTML={{ __html: localResponse.PageNumbers || localResponse.pageNumbers || "—" }} />
              </div>
            </div>
          ) : null}

          {/* Attachments */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-black uppercase tracking-widest block">
              Attachments
            </span>
            <div className="bg-white border border-gray-200">
              <div className="p-4 sm:p-5">
                <RenderFiles
                  files={localResponse.files}
                  table="rfqResponse"
                  parentId={localResponse.id}
                  onShareFile={(_, file) => openProposalShare(localResponse, file)}
                />
              </div>
              {["client", "client_admin", "admin", "operation_executive", "dept_manager", "deputy_manager", "project_manager", "estimation_head"].includes(userRole) && (
                <div className="bg-gray-50/50 border-t border-gray-100 p-3 flex justify-end">
                  <button
                    onClick={() => {
                      setReplyTargetId(localResponse.id);
                      setReplyMode(true);
                    }}
                    className="px-4 py-2 bg-[#dbe8d3] text-black border border-black/80 font-bold text-[10px] uppercase tracking-widest hover:bg-[#c9d8c0]"
                  >
                    REPLY TO THREAD
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Reply Form Section */}
          {replyMode && (
            <div className="mt-8 border-t border-black pt-8 space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center gap-3">
                <div className="w-1 h-5 bg-[#6bbd45] rounded-full"></div>
                <h3 className="text-sm font-bold text-black uppercase tracking-widest">
                  Write a Reply
                </h3>
              </div>

              {/* Reply message */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-black uppercase tracking-widest">Message</label>
                <RichTextEditor
                  value={replyMessage}
                  onChange={setReplyMessage}
                  placeholder="Type your reply..."
                />
              </div>

              {/* Status Dropdown */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-black">
                  Response Status
                </label>
                <select
                  value={replyStatus}
                  onChange={(e) => setReplyStatus(e.target.value)}
                  className="w-full border-2 border-black rounded-lg p-3 text-sm font-bold uppercase outline-none bg-white"
                >
                  <option value="">SELECT STATUS</option>
                  {(() => {
                    const tType = localResponse?.type || localResponse?.Type;
                    return (
                      <>
                        <option value="WBT_SUBMITTED">WBT Submitted</option>
                        <option value="PENDING">Pending</option>
                        {tType === "MTO" ? (
                          <option value="COMPLETED">COMPLETED</option>
                        ) : (
                          <option value="APPROVED">Approved/Awarded</option>
                        )}
                        <option value="REJECTED">Rejected</option>
                        <option value="CLARIFICATION_REQUIRED">Needs Clarification</option>
                      </>
                    );
                  })()}
                </select>
              </div>

              {/* Type Dropdown */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-black">
                  Type
                </label>
                <select
                  value={replyType}
                  onChange={(e) => setReplyType(e.target.value)}
                  className="w-full border-2 border-black rounded-lg p-3 text-sm font-bold uppercase outline-none bg-white"
                >
                  <option value="">SELECT TYPE</option>
                  <option value="MTO">MTO</option>
                  <option value="DETAILING">DETAILING</option>
                </select>
              </div>

              {/* File Upload */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-black">
                  Attach Files (Optional)
                </label>
                <MultipleFileUpload onFilesChange={setReplyFiles} initialFiles={replyFiles} />
              </div>

              {/* ACTION BUTTONS */}
              <div className="flex justify-end gap-3 pt-2">
                <button 
                  onClick={() => setReplyMode(false)} 
                  className="px-6 py-2 bg-gray-100 border-2 border-black text-black font-bold uppercase tracking-widest rounded-lg hover:bg-gray-200 transition-all text-xs"
                >
                  Cancel
                </button>
                <button
                  className="px-6 py-2 bg-green-200 border-2 border-black text-black font-bold uppercase tracking-widest rounded-lg hover:bg-green-300 transition-all text-xs"
                  onClick={handleReplySubmit}
                >
                  Send Reply
                </button>
              </div>
            </div>
          )}

          {/* Replies Section */}
          {localResponse.childResponses?.length > 0 && (
            <div className="pt-6 pb-2">
              <div className="flex items-center mb-6">
                <div className="flex-1 border-t border-gray-200"></div>
                <span className="mx-4 text-gray-400 font-bold uppercase tracking-widest text-xs">
                  THREAD ({localResponse.childResponses.length} REPLIES)
                </span>
                <div className="flex-1 border-t border-gray-200"></div>
              </div>
              {renderThread(localResponse)}
            </div>
          )}
        </div>
      </div>
    </div>
      {proposalShare && createPortal(
        <div className="fixed inset-0 z-[10010] flex items-center justify-center bg-black/60 p-4" onClick={() => !isCreatingProposalLink && setProposalShare(null)}>
          <form className="w-full max-w-lg space-y-4 border border-black bg-white p-6 shadow-xl" onSubmit={handleCreateProposalLink} onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold uppercase">Share Proposal</h2>
                <p className="mt-1 text-sm text-gray-600">{proposalShare.file.originalName || "Proposal file"}</p>
              </div>
              <button type="button" className="border border-black px-3 py-1 text-xs font-bold" onClick={() => setProposalShare(null)} disabled={isCreatingProposalLink}>CLOSE</button>
            </div>
            {generatedProposalLink ? (
              <div className="space-y-2">
                <label htmlFor="generated-proposal-link" className="block text-xs font-bold uppercase">
                  Proposal link
                </label>
                <div className="flex gap-2">
                  <input
                    id="generated-proposal-link"
                    type="text"
                    readOnly
                    value={generatedProposalLink}
                    onFocus={(event) => event.target.select()}
                    className="min-w-0 flex-1 border border-gray-300 bg-gray-50 p-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleCopyProposalLink}
                    className="shrink-0 bg-[#dbe8d3] px-4 py-2 text-xs font-bold uppercase"
                  >
                    Copy link
                  </button>
                </div>
              </div>
            ) : (
              <>
                <label className="block text-xs font-bold uppercase">
                  Fabricator POC
                  <select
                    required
                    value={selectedPocId}
                    onChange={(event) => setSelectedPocId(event.target.value)}
                    disabled={isLoadingPocs || fabricatorPocs.length === 0}
                    className="mt-1 w-full border border-gray-300 bg-white p-2 text-sm font-normal normal-case disabled:bg-gray-100"
                  >
                    <option value="">
                      {isLoadingPocs
                        ? "Loading POCs..."
                        : fabricatorPocs.length
                          ? "Select a POC"
                          : "No POCs available"}
                    </option>
                    {fabricatorPocs.map((poc) => {
                      const id = poc.id || poc._id || poc.userId;
                      const name =
                        [poc.firstName, poc.middleName, poc.lastName].filter(Boolean).join(" ").trim() ||
                        poc.name ||
                        poc.username;
                      return id && name ? (
                        <option key={id} value={String(id)}>
                          {name}
                          {poc.designation ? ` — ${poc.designation}` : ""}
                        </option>
                      ) : null;
                    })}
                  </select>
                </label>
                <label className="block text-xs font-bold uppercase">
                  Link expires
                  <input
                    required
                    type="datetime-local"
                    min={new Date().toISOString().slice(0, 16)}
                    value={proposalExpiresAt}
                    onChange={(event) => setProposalExpiresAt(event.target.value)}
                    className="mt-1 w-full border border-gray-300 p-2 text-sm font-normal normal-case"
                  />
                </label>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isCreatingProposalLink}
                    className="bg-[#dbe8d3] px-5 py-2 text-xs font-bold uppercase disabled:opacity-50"
                  >
                    {isCreatingProposalLink ? "Creating..." : "Create Link"}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>,
        document.body
      )}
    </>
  );
};

export default ResponseDetailsModal;
