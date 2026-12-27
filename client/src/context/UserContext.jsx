import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import UserServices from "../services/user.service";
import { toast } from "react-toastify";
import { useAuth } from "./AuthContext";
import { ConversationServices } from "../services/conversation.service";

const UserContext = createContext(null);

export function UserProvider({ children }) {
  const { user, isAuthenticated, isLoading } = useAuth();

  const userId = user?._id || user?.id || user?.sub;

  const [documents, setDocuments] = useState([]);
  const [newDocuments, setNewDocuments] = useState([]);
  const [searchResults, setSearchResults] = useState([]);

  // API REQUEST STATUSES
  const [documentsStatus, setDocumentsStatus] = useState("idle");
  const [uploadStatus, setUploadStatus] = useState("idle");
  const [deleteStatus, setDeleteStatus] = useState("idle");
  const [searchStatus, setSearchStatus] = useState("idle");

  const [conversations, setConversations] = useState([]);
const [activeConversation, setActiveConversation] = useState(null);
const [conversationStatus, setConversationStatus] = useState("idle");

  // Prevent older search responses from replacing newer results.
  const searchRequestId = useRef(0);

  // GET ALL DOCUMENTS
  const getDocuments = useCallback(async () => {
    setDocumentsStatus("loading");

    try {
      const response = await UserServices.getDocuments();

      if (!Array.isArray(response)) {
        throw new Error("Invalid documents response from server.");
      }

      setDocuments(response);
      setDocumentsStatus("success");

      return response;
    } catch (error) {
      console.error("Get documents error:", error);

      setDocumentsStatus("error");
      toast.error("Failed to retrieve documents.");

      throw error;
    }
  }, []);

  // UPLOAD DOCUMENT
  const uploadDocument = useCallback(async (formData) => {
    setUploadStatus("loading");

    try {
      const response = await UserServices.uploadDocument(formData);

      setNewDocuments((prev) => [response, ...prev]);
      setDocuments((prev) => [response, ...prev]);

      setUploadStatus("success");
      toast.success("Document uploaded successfully!");

      return response;
    } catch (error) {
      console.error("Upload document error:", error);

      setUploadStatus("error");
      toast.error(
        error.response?.data?.message || "Failed to upload document."
      );

      throw error;
    }
  }, []);

  // DELETE DOCUMENT
  const deleteDocument = useCallback(async (documentId) => {
    setDeleteStatus("loading");

    try {
      const response = await UserServices.delDocument(documentId);

      // Remove the deleted document from the main list.
      setDocuments((prev) =>
        prev.filter((doc) => doc._id !== documentId)
      );

      // Remove it from upload history too.
      setNewDocuments((prev) =>
        prev.filter((doc) => doc._id !== documentId)
      );

      // Remove it from current search results.
      setSearchResults((prev) =>
        prev.filter((doc) => doc._id !== documentId)
      );

      setDeleteStatus("success");
      toast.success("Document deleted successfully!");

      return response;
    } catch (error) {
      console.error("Delete document error:", error);

      setDeleteStatus("error");
      toast.error(
        error.response?.data?.message || "Failed to delete document."
      );

      throw error;
    }
  }, []);

  // SEARCH DOCUMENTS
  const searchDocuments = useCallback(async (query) => {
    const trimmedQuery = query.trim();

    // Empty search: return to the normal documents list.
    if (!trimmedQuery) {
      searchRequestId.current += 1;
      setSearchResults([]);
      setSearchStatus("idle");
      return [];
    }

    const requestId = ++searchRequestId.current;

    setSearchStatus("searching");

    try {
      const response = await UserServices.searchDocuments(trimmedQuery);

      if (!Array.isArray(response)) {
        throw new Error("Invalid search response from server.");
      }

      // Ignore an older response.
      if (requestId !== searchRequestId.current) {
        return response;
      }

      setSearchResults(response);
      setSearchStatus("success");

      return response;
    } catch (error) {
      console.error("Search documents error:", error);

      // Only update state for the latest request.
      if (requestId === searchRequestId.current) {
        setSearchResults([]);
        setSearchStatus("error");
        toast.error("Failed to search documents.");
      }

      throw error;
    }
  }, []);

  /// ASK AI
  // ASK AI
const askAi = useCallback(async (question, documentIds) => {
  try {
    const response = await UserServices.askAi(question, documentIds);
    return response;
  } catch (error) {
    console.error("Ask AI error:", error);

    toast.error(
      error.response?.data?.message || "Failed to get AI response."
    );

    throw error;
  }
}, []);


const askAiStream = useCallback(
  async (
    conversationId,
    question,
    documentIds,
    onChunk,
    onSources,
    signal
  ) => {
    return ConversationServices.askStream(
      conversationId,
      question,
      documentIds,
      onChunk,
      onSources,
      signal
    );
  },
  []
);

// LOAD CONVERSATION LIST
const getConversations = useCallback(async () => {
  setConversationStatus("loading");

  try {
    const response = await ConversationServices.getAll();

    const list = Array.isArray(response)
      ? response
      : response?.conversations || [];

    setConversations(list);
    setConversationStatus("success");

    return list;
  } catch (error) {
    console.error("Load conversations error:", error);
    setConversationStatus("error");
    throw error;
  }
}, []);

// CREATE NEW CONVERSATION
const createConversation = useCallback(async (documentIds = []) => {
  try {
    const response = await ConversationServices.create(documentIds);

    const conversation = response?.conversation || response;

    setActiveConversation(conversation);

    setConversations((previous) => [
      conversation,
      ...previous,
    ]);

    return conversation;
  } catch (error) {
    console.error("Create conversation error:", error);
    throw error;
  }
}, []);

// OPEN EXISTING CONVERSATION
const openConversation = useCallback(async (id) => {
  try {
    setConversationStatus("loading");

    const response = await ConversationServices.getById(id);

    const conversation = response?.conversation || response;

    setActiveConversation(conversation);
    setConversationStatus("success");

    return conversation;
  } catch (error) {
    console.error("Open conversation error:", error);
    setConversationStatus("error");
    throw error;
  }
}, []);

// DELETE CONVERSATION
const deleteConversation = useCallback(async (id) => {
  try {
    await ConversationServices.delete(id);

    setConversations((previous) =>
      previous.filter((item) => item._id !== id)
    );

    if (activeConversation?._id === id) {
      setActiveConversation(null);
    }
  } catch (error) {
    console.error("Delete conversation error:", error);
    throw error;
  }
}, [activeConversation]);

// RENAME CONVERSATION
const renameConversation = useCallback(async (id, title) => {
  try {
    const response = await ConversationServices.rename(id, title);
    const updatedConversation = response?.conversation || response;

    setConversations((previous) =>
      previous.map((item) =>
        item._id === id
          ? { ...item, ...updatedConversation, title }
          : item
      )
    );

    setActiveConversation((previous) =>
      previous?._id === id
        ? { ...previous, ...updatedConversation, title }
        : previous
    );

    return updatedConversation;
  } catch (error) {
    console.error("Rename conversation error:", error);
    throw error;
  }
}, []);

  // FETCH DOCUMENTS AFTER AUTHENTICATION
  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated || !userId) {
      searchRequestId.current += 1;

      setDocuments([]);
      setNewDocuments([]);
      setSearchResults([]);

      setDocumentsStatus("idle");
      setUploadStatus("idle");
      setDeleteStatus("idle");
      setSearchStatus("idle");

      return;
    }

    getDocuments().catch(() => {});
  }, [isLoading, isAuthenticated, userId, getDocuments]);

 const value = {
  documents,
  newDocuments,
  documentsStatus,
  uploadStatus,
  deleteStatus,
  searchStatus,
  searchResults,

  getDocuments,
  uploadDocument,
  deleteDocument,
  searchDocuments,

  askAi,
  askAiStream,

  conversations,
  activeConversation,
  conversationStatus,

  getConversations,
  createConversation,
  openConversation,
  deleteConversation,
  setActiveConversation,
  renameConversation
};

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);

  if (!context) {
    throw new Error("useUser must be used inside UserProvider");
  }

  return context;
}
