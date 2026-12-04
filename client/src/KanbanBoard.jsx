
import { useState } from 'react';

const COLUMNS = [
  {
    id: 'new',
    title: 'New Leads',
    description: 'Awaiting contact',
    color: '#6366f1',
    icon: '🆕'
  },
  {
    id: 'contacted',
    title: 'Contacted',
    description: 'Communication started',
    color: '#f59e0b',
    icon: '📞'
  },
  {
    id: 'converted',
    title: 'Converted',
    description: 'Successful leads',
    color: '#10b981',
    icon: '🎯'
  }
];

export default function KanbanBoard({
  leads = [],
  onStatusChange,
  onOpenLead
}) {
  const [draggedId, setDraggedId] = useState(null);
  const [dragOverColumn, setDragOverColumn] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const moveLead = async (leadId, newStatus) => {
    const lead = leads.find(item => item._id === leadId);

    if (!lead || lead.status === newStatus || updatingId) {
      return;
    }

    setUpdatingId(leadId);

    try {
      await onStatusChange(leadId, newStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDrop = async (event, newStatus) => {
    event.preventDefault();

    const leadId = event.dataTransfer.getData('text/plain');

    setDraggedId(null);
    setDragOverColumn(null);

    if (leadId) {
      await moveLead(leadId, newStatus);
    }
  };

  return (
    <section className="kanban-section">
      <div className="kanban-heading">
        <div>
          <h2>🗂️ Kanban Lead Pipeline</h2>
          <p className="muted">
            Drag leads between columns or use the status selector.
          </p>
        </div>

        <span className="chart-label">
          {leads.length} leads
        </span>
      </div>

      <div className="kanban-board">
        {COLUMNS.map(column => {
          const columnLeads = leads.filter(
            lead => lead.status === column.id
          );

          return (
            <div
              key={column.id}
              className={[
                'kanban-column',
                dragOverColumn === column.id ? 'kanban-column-active' : ''
              ].join(' ')}
              onDragOver={event => {
                event.preventDefault();
                setDragOverColumn(column.id);
              }}
              onDragLeave={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setDragOverColumn(null);
                }
              }}
              onDrop={event => handleDrop(event, column.id)}
            >
              <div className="kanban-column-header">
                <div>
                  <span
                    className="kanban-column-icon"
                    style={{ backgroundColor: column.color }}
                  >
                    {column.icon}
                  </span>

                  <div>
                    <h3>{column.title}</h3>
                    <small>{column.description}</small>
                  </div>
                </div>

                <span className="kanban-count">
                  {columnLeads.length}
                </span>
              </div>

              <div className="kanban-cards">
                {columnLeads.map(lead => (
                  <article
                    key={lead._id}
                    className={[
                      'kanban-card',
                      draggedId === lead._id ? 'kanban-card-dragging' : ''
                    ].join(' ')}
                    draggable={updatingId !== lead._id}
                    onDragStart={event => {
                      setDraggedId(lead._id);
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('text/plain', lead._id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverColumn(null);
                    }}
                  >
                    <div className="kanban-card-top">
                      <span className="kanban-card-source">
                        {lead.source || 'Unknown source'}
                      </span>

                      <span className="kanban-drag-icon" title="Drag lead">
                        ⠿
                      </span>
                    </div>

                    <button
                      type="button"
                      className="kanban-lead-name"
                      onClick={() => onOpenLead(lead._id)}
                    >
                      {lead.name}
                    </button>

                    <p className="kanban-lead-email">
                      {lead.email}
                    </p>

                    {lead.phone && (
                      <p className="kanban-lead-phone">
                        📱 {lead.phone}
                      </p>
                    )}

                    <div className="kanban-card-footer">
                      <small>
                        {lead.createdAt
                          ? new Date(lead.createdAt).toLocaleDateString()
                          : 'Recently added'}
                      </small>

                      <select
                        aria-label={`Change status for ${lead.name}`}
                        value={lead.status}
                        disabled={updatingId === lead._id}
                        onChange={event =>
                          moveLead(lead._id, event.target.value)
                        }
                      >
                        {COLUMNS.map(item => (
                          <option key={item.id} value={item.id}>
                            {item.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    {updatingId === lead._id && (
                      <small className="kanban-updating">
                        Updating...
                      </small>
                    )}
                  </article>
                ))}

                {columnLeads.length === 0 && (
                  <div className="kanban-empty">
                    <span>📭</span>
                    <p>No leads in this stage</p>
                    <small>Drag a lead here to move it.</small>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

