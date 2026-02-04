import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import "../styles/officer-dashboard.css";
import {
  Clipboard,
  BarChart2,
  Megaphone,
  Bell,
  Mail,
  Phone,
  CheckCircle,
} from "lucide-react";

interface AssignedIssue {
  _id: string;
  title: string;
  description: string;
  status: string;
  department?: { name: string };
  priority: string;
  location: {
    type: string;
    coordinates: [number, number];
    address: string;
  };
  createdAt: string;
  updates: any[];
  photos: string[];
  reportedBy: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  };
}

interface Notification {
  _id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export const OfficerDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [assignedIssues, setAssignedIssues] = useState<AssignedIssue[]>([]);
  const [selectedIssue, setSelectedIssue] = useState<AssignedIssue | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [activeTab, setActiveTab] = useState("issues"); // issues, workload, announcements, notifications
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationCount, setNotificationCount] = useState(0);
  const [stats, setStats] = useState({
    total: 0,
    enRoute: 0,
    inProgress: 0,
    resolved: 0,
    pending: 0,
  });

  // Announcements
  const [myAnnouncements, setMyAnnouncements] = useState<any[]>([]);
  const [announcementForm, setAnnouncementForm] = useState({
    title: "",
    description: "",
    content: "",
    visibleTo: "all",
    image: "",
  });
  const [announcementImagePreview, setAnnouncementImagePreview] = useState<
    string | null
  >(null);
  const [editingAnnouncementId, setEditingAnnouncementId] = useState<
    string | null
  >(null);
  const [editingForm, setEditingForm] = useState({
    title: "",
    description: "",
    content: "",
    visibleTo: "all",
    image: "",
  });
  const [editingImagePreview, setEditingImagePreview] = useState<string | null>(
    null,
  );

  // Status update form
  const [newStatus, setNewStatus] = useState("");
  const [comment, setComment] = useState("");
  const [submittingStatus, setSubmittingStatus] = useState(false);

  // Photo upload
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoPreviewUrls, setPhotoPreviewUrls] = useState<string[]>([]);
  // Reporter info popup
  const [showReporterInfo, setShowReporterInfo] = useState(false);
  // Status update modal
  const [showStatusModal, setShowStatusModal] = useState(false);

  useEffect(() => {
    fetchAssignedIssues();
    fetchNotifications();
    fetchMyAnnouncements();
  }, []);

  const fetchMyAnnouncements = async () => {
    try {
      const res = await api.get("/announcements/user/my-announcements");
      setMyAnnouncements(res.data.announcements || []);
    } catch (err) {
      console.error("Failed to load my announcements", err);
    }
  };

  const handleAnnouncementChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = e.target as any;
    setAnnouncementForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleAnnouncementImageChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      setAnnouncementForm((prev) => ({ ...prev, image: base64 }));
      setAnnouncementImagePreview(base64);
    };
    reader.readAsDataURL(file);
  };

  const submitAnnouncement = async () => {
    const title = announcementForm.title?.trim();
    const description = announcementForm.description?.trim();
    const content = announcementForm.content?.trim();

    if (!title || !description || !content) {
      setError("Title, description and content are required for announcements");
      return;
    }
    try {
      setError("");
      const payload = { ...announcementForm, title, description, content };
      await api.createAnnouncement(payload);
      setSuccessMessage("Announcement created successfully");
      setAnnouncementForm({
        title: "",
        description: "",
        content: "",
        visibleTo: "all",
        image: "",
      });
      setAnnouncementImagePreview(null);
      fetchMyAnnouncements();
      setTimeout(() => setSuccessMessage(""), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to create announcement");
    }
  };

  const startEditAnnouncement = (a: any) => {
    setEditingAnnouncementId(a._id);
    setEditingForm({
      title: a.title || "",
      description: a.description || "",
      content: a.content || "",
      visibleTo: a.visibleTo || "all",
      image: a.image || "",
    });
    setEditingImagePreview(a.image || null);
  };
  const cancelEdit = () => {
    setEditingAnnouncementId(null);
    setEditingForm({
      title: "",
      description: "",
      content: "",
      visibleTo: "all",
      image: "",
    });
    setEditingImagePreview(null);
  };

  const fetchAssignedIssues = async () => {
    try {
      setLoading(true);
      const response = await api.getAssignedIssues();
      const issues = response.data.issues || [];
      setAssignedIssues(issues);

      // Calculate stats
      const statsCalc = {
        total: issues.length,
        enRoute: issues.filter((i: any) => i.status === "en_route").length,
        inProgress: issues.filter((i: any) => i.status === "in_progress")
          .length,
        resolved: issues.filter((i: any) => i.status === "resolved").length,
        pending: issues.filter(
          (i: any) => i.status === "assigned" || i.status === "verified",
        ).length,
      };
      setStats(statsCalc);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to load assigned issues");
    } finally {
      setLoading(false);
    }
  };

  const fetchNotifications = async () => {
    try {
      const response = await api.get("/notifications");
      const notifs = response.data.notifications || [];
      setNotifications(notifs);

      // Get unread count
      const countResponse = await api.get("/notifications/count/unread");
      setNotificationCount(countResponse.data.count || 0);
    } catch (err: any) {
      console.error("Failed to load notifications:", err);
    }
  };

  const handleStatusUpdate = async () => {
    if (!selectedIssue || !newStatus) return;

    try {
      setSubmittingStatus(true);
      setError("");
      setSuccessMessage("");

      await api.put(`/issues/${selectedIssue._id}/status`, {
        status: newStatus,
        comment,
        photos: photoPreviewUrls,
      });

      setSuccessMessage("Issue status updated successfully!");
      setSelectedIssue(null);
      setNewStatus("");
      setComment("");
      setPhotoFiles([]);
      setPhotoPreviewUrls([]);

      // Refresh issues and notifications
      fetchAssignedIssues();
      fetchNotifications();

      // Clear success message after 3 seconds
      setTimeout(() => setSuccessMessage(""), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to update issue status");
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handleAddComment = async () => {
    if (!selectedIssue || !comment) return;

    try {
      setSubmittingStatus(true);
      setError("");

      await api.post(`/issues/${selectedIssue._id}/comments`, {
        comment,
        photos: photoPreviewUrls,
      });

      setComment("");
      setPhotoFiles([]);
      setPhotoPreviewUrls([]);

      // Refresh the selected issue
      const response = await api.get(`/issues/${selectedIssue._id}`);
      setSelectedIssue(response.data.issue);
      setSuccessMessage("Comment added successfully!");
      setTimeout(() => setSuccessMessage(""), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to add comment");
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      setPhotoFiles([...photoFiles, ...files]);

      // Create preview URLs
      files.forEach((file) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          setPhotoPreviewUrls((prev) => [...prev, reader.result as string]);
        };
        reader.readAsDataURL(file);
      });
    }
  };

  const removePhoto = (index: number) => {
    setPhotoFiles((prev) => prev.filter((_, i) => i !== index));
    setPhotoPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const markNotificationAsRead = async (notificationId: string) => {
    try {
      await api.put(`/notifications/${notificationId}/read`);
      setNotifications((prev) =>
        prev.map((n) =>
          n._id === notificationId ? { ...n, isRead: true } : n,
        ),
      );
      // Refresh unread count from server to avoid stale state
      try {
        const countRes = await api.get("/notifications/count/unread");
        setNotificationCount(countRes.data.count || 0);
      } catch (err) {
        setNotificationCount((c) => Math.max(0, c - 1));
      }
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setSuccessMessage("All notifications marked as read");
      // Refresh notifications and unread count
      await fetchNotifications();
      setTimeout(() => setSuccessMessage(""), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to mark all as read");
    }
  };

  const getStatusBadgeClass = (status: string) => {
    const statusMap: { [key: string]: string } = {
      assigned: "badge-primary",
      pending: "badge-warning",
      verified: "badge-info",
      en_route: "badge-secondary",
      in_progress: "badge-info",
      resolved: "badge-success",
    };
    return statusMap[status] || "badge-default";
  };

  if (loading) {
    return (
      <div className="officer-dashboard">
        <div className="loading">Loading your dashboard...</div>
      </div>
    );
  }

  return (
    <div className="officer-dashboard">
      <div className="dashboard-header">
        <h1>
          <BarChart2 size={20} /> Officer Dashboard
        </h1>
        <p>
          Welcome, {user?.firstName} {user?.lastName}! Manage your assigned
          issues and announcements.
        </p>
      </div>

      {error && (
        <div className="alert alert-error">
          <span style={{ marginRight: 8 }}>✕</span> {error}
          <button onClick={() => setError("")}>Close</button>
        </div>
      )}

      {successMessage && (
        <div className="alert alert-success">
          <CheckCircle size={14} style={{ marginRight: 8 }} /> {successMessage}
          <button onClick={() => setSuccessMessage("")}>Close</button>
        </div>
      )}

      {/* Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-number">{stats.total}</div>
          <div className="stat-label">Total Assigned</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{stats.pending}</div>
          <div className="stat-label">Pending</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{stats.enRoute}</div>
          <div className="stat-label">En Route</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{stats.inProgress}</div>
          <div className="stat-label">In Progress</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{stats.resolved}</div>
          <div className="stat-label">✓ Resolved</div>
        </div>
        {notificationCount > 0 && (
          <div className="stat-card notification-badge">
            <div className="stat-number">{notificationCount}</div>
            <div className="stat-label">New Notifications</div>
          </div>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="dashboard-tabs">
        <button
          className={`tab-btn ${activeTab === "issues" ? "active" : ""}`}
          onClick={() => setActiveTab("issues")}
        >
          <Clipboard size={14} style={{ marginRight: 8 }} /> Issues ({stats.total})
        </button>

        <button
          className={`tab-btn ${activeTab === "create_announcement" ? "active" : ""}`}
          onClick={() => setActiveTab("create_announcement")}
        >
          <Megaphone size={14} style={{ marginRight: 8 }} /> Create Announcement
        </button>

        <button
          className={`tab-btn ${activeTab === "my_announcements" ? "active" : ""}`}
          onClick={() => {
            setActiveTab("my_announcements");
            fetchMyAnnouncements();
          }}
        >
          <Megaphone size={14} style={{ marginRight: 8 }} /> My Announcements
        </button>

        <button
          className={`tab-btn ${activeTab === 'workload' ? 'active' : ''}`}
          onClick={() => setActiveTab('workload')}
        >
          Workload
        </button>

        <button
          className={`tab-btn ${activeTab === 'announcements' ? 'active' : ''}`}
          onClick={() => setActiveTab('announcements')}
        >
          Announcements
        </button>

        <button
          className={`tab-btn ${activeTab === "notifications" ? "active" : ""}`}
          onClick={() => setActiveTab("notifications")}
        >
          <Bell size={14} style={{ marginRight: 8 }} /> Notifications {notificationCount > 0 && `(${notificationCount})`}
        </button>
      </div>

      {/* Tab Content */}
      <div className="tab-content">
        {/* Issues Tab */}
        {activeTab === "issues" && (
          <div className="issues-section">
            <div className="issues-list">
              <h2>Assigned Issues</h2>
              {assignedIssues.length === 0 ? (
                <div className="no-data">
                  <p>No issues assigned yet. Check back soon!</p>
                </div>
              ) : (
                <table className="issues-table">
                  <thead>
                    <tr>
                      <th>Issue</th>
                      <th>Department</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Assigned</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignedIssues.map((issue) => (
                      <tr key={issue._id}>
                        <td className="issue-title">{issue.title}</td>
                        <td>{issue.department?.name || "N/A"}</td>
                        <td>
                          <span className={`badge badge-${issue.priority}`}>
                            {issue.priority.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge ${getStatusBadgeClass(issue.status)}`}
                          >
                            {issue.status.replace("_", " ").toUpperCase()}
                          </span>
                        </td>
                        <td>
                          {new Date(issue.createdAt).toLocaleDateString()}
                        </td>
                        <td>
                          <button
                            className="btn btn-sm btn-primary"
                            onClick={() => {
                              setSelectedIssue(issue);
                              setNewStatus(issue.status);
                            }}
                          >
                            View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Issue Details Modal */}
          </div>
        )}

        {/* Create Announcement Tab (Create form only) */}
        {activeTab === "create_announcement" && (
          <div className="announcements-section">
            <h2> Create Announcement</h2>

            <div className="announcement-form">
              <h3>Create Announcement</h3>
              <div className="form-group">
                <label>Title</label>
                <input
                  name="title"
                  value={announcementForm.title}
                  onChange={handleAnnouncementChange}
                  placeholder="Short announcement title"
                />
              </div>

              <div className="form-group">
                <label>Description</label>
                <textarea
                  name="description"
                  value={announcementForm.description}
                  onChange={handleAnnouncementChange}
                  rows={2}
                />
              </div>

              <div className="form-group">
                <label>Content</label>
                <textarea
                  name="content"
                  value={announcementForm.content}
                  onChange={handleAnnouncementChange}
                  rows={4}
                />
              </div>

              <div className="form-group">
                <label>Visible To</label>
                <select
                  name="visibleTo"
                  value={announcementForm.visibleTo}
                  onChange={handleAnnouncementChange}
                >
                  <option value="all">All</option>
                  <option value="officers">Officers</option>
                  <option value="citizens">Citizens</option>
                </select>
              </div>

              <div className="form-group">
                <label>Image (optional)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAnnouncementImageChange}
                />
                {announcementImagePreview && (
                  <div className="photo-preview">
                    <div className="photo-item">
                      <img src={announcementImagePreview} alt="Announcement" />
                    </div>
                  </div>
                )}
              </div>

              <div className="form-actions">
                <button
                  className="btn btn-primary"
                  onClick={submitAnnouncement}
                >
                  Publish Announcement
                </button>
              </div>
            </div>
          </div>
        )}

        {/* My Announcements Tab (separate section) */}
        {activeTab === "my_announcements" && (
          <div className="my-announcements-section">
            <h2> Your Announcements</h2>
            {myAnnouncements.length === 0 ? (
              <div className="no-data">No announcements yet.</div>
            ) : (
              <div className="announcements-list">
                {myAnnouncements.map((a) => (
                  <div key={a._id} className="announcement-item">
                    {editingAnnouncementId === a._id ? (
                      <div className="announcement-edit-form">
                        <div className="form-group">
                          <label>Title</label>
                          <input
                            name="title"
                            value={editingForm.title}
                            onChange={handleEditChange}
                          />
                        </div>
                        <div className="form-group">
                          <label>Description</label>
                          <textarea
                            name="description"
                            value={editingForm.description}
                            onChange={handleEditChange}
                            rows={2}
                          />
                        </div>
                        <div className="form-group">
                          <label>Content</label>
                          <textarea
                            name="content"
                            value={editingForm.content}
                            onChange={handleEditChange}
                            rows={4}
                          />
                        </div>
                        <div className="form-group">
                          <label>Visible To</label>
                          <select
                            name="visibleTo"
                            value={editingForm.visibleTo}
                            onChange={handleEditChange}
                          >
                            <option value="all">All</option>
                            <option value="officers">Officers</option>
                            <option value="citizens">Citizens</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>Image (optional)</label>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleEditImageChange}
                          />
                          {editingImagePreview && (
                            <div className="photo-preview">
                              <div className="photo-item">
                                <img
                                  src={editingImagePreview}
                                  alt="Edit preview"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="form-actions">
                          <button
                            className="btn btn-primary"
                            onClick={submitEditAnnouncement}
                          >
                            Save
                          </button>
                          <button
                            className="btn btn-secondary"
                            onClick={cancelEdit}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <h4>{a.title}</h4>
                        <small>{new Date(a.createdAt).toLocaleString()}</small>
                        <p>{a.description}</p>
                        <div className="announcement-actions">
                          {(user?.role === "admin" ||
                            user?.id === a.author?._id) && (
                            <>
                              <button
                                className="btn btn-sm"
                                onClick={() => startEditAnnouncement(a)}
                              >
                                Edit
                              </button>
                              <button
                                className="btn btn-sm btn-danger"
                                onClick={() => handleDeleteAnnouncement(a._id)}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

<<<<<<< HEAD
=======
        {/* Workload Tab */}
        {activeTab === 'workload' && (
          <div className="workload-section">
            <h2> Your Workload Summary</h2>
            <div className="workload-grid">
              <div className="workload-card">
                <h3>Pending Tasks</h3>
                <div className="workload-number">{stats.pending}</div>
                <p>Assigned but not yet started</p>
              </div>
              <div className="workload-card">
                <h3>Currently Working</h3>
                <div className="workload-number">{stats.enRoute + stats.inProgress}</div>
                <p>En Route or In Progress</p>
              </div>
              <div className="workload-card success">
                <h3>Completed</h3>
                <div className="workload-number">{stats.resolved}</div>
                <p>✓ Resolved issues</p>
              </div>
              <div className="workload-card">
                <h3>Completion Rate</h3>
                <div className="workload-number">
                  {stats.total > 0 ? Math.round((stats.resolved / stats.total) * 100) : 0}%
                </div>
                <p>Of assigned issues</p>
              </div>
            </div>

            <div className="workload-details">
              <h3>Recent Activity</h3>
              {assignedIssues.slice(0, 5).map((issue) => (
                <div key={issue._id} className="activity-item">
                  <span className={`badge ${getStatusBadgeClass(issue.status)}`}>
                    {issue.status.replace('_', ' ')}
                  </span>
                  <span className="activity-title">{issue.title}</span>
                  <span className="activity-date">{new Date(issue.createdAt).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Announcements Tab */}
        {activeTab === 'announcements' && (
          <div className="announcements-section">
            <h2> Manage Your Announcements</h2>
            <button
              className="btn btn-primary btn-lg"
              onClick={() => navigate('/officer/announcements/create')}
            >
              ➕ Create New Announcement
            </button>
            <button
              className="btn btn-secondary btn-lg"
              onClick={() => navigate('/officer/announcements')}
            >
              📋 View All My Announcements
            </button>
          </div>
        )}

>>>>>>> origin/main
        {/* Notifications Tab */}
        {activeTab === "notifications" && (
          <div className="notifications-section">
<<<<<<< HEAD
            <h2>Your Notifications</h2>
            <div className="notifications-actions">
              <button className="btn btn-secondary" onClick={markAllAsRead}>
                Mark all as read
              </button>
            </div>
=======
            <h2> Your Notifications</h2>
>>>>>>> origin/main
            {notifications.length === 0 ? (
              <div className="no-data">
                <p>No notifications yet. You're all caught up!</p>
              </div>
            ) : (
              <div className="notifications-list">
                {notifications.map((notif) => (
                  <div
                    key={notif._id}
                    className={`notification-item ${notif.isRead ? "read" : "unread"}`}
                  >
                    <div className="notification-header">
                      <h4>{notif.title}</h4>
                      {!notif.isRead && (
                        <button
                          className="mark-read-btn"
                          onClick={() => markNotificationAsRead(notif._id)}
                        >
                          Mark as read
                        </button>
                      )}
                    </div>
                    <p>{notif.message}</p>
                    <small>{new Date(notif.createdAt).toLocaleString()}</small>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
