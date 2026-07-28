const STORAGE_KEY = 'kanban_tasks';
const STATUS_COLORS = {
    'todo': '#cbd5e1',
    'in-progress': '#f59e0b',
    'completed': '#10b981'
};
const STATUS_ACTIONS = {
    'todo': [
        { status: 'in-progress', label: 'Start', icon: 'fa-play', className: 'btn-start' },
        { status: 'completed', label: 'Complete', icon: 'fa-check', className: 'btn-complete' },
    ],
    'in-progress': [
        { status: 'todo', label: 'To Do', icon: 'fa-arrow-rotate-left', className: 'btn-todo' },
        { status: 'completed', label: 'Complete', icon: 'fa-check', className: 'btn-complete' },
    ],
    'completed': [
        { status: 'todo', label: 'To Do', icon: 'fa-arrow-rotate-left', className: 'btn-todo' },
        { status: 'in-progress', label: 'Start', icon: 'fa-play', className: 'btn-start' },
    ],
};
let draggedTaskId = null;
let editingTaskId = null;
function getEl(id) {
    const el = document.getElementById(id);
    if (!el) {
        throw new Error(`Element with id "${id}" was not found in the DOM.`);
    }
    return el;
}
function markInvalid(input) {
    input.classList.add('is-invalid');
}
function clearInvalid(input) {
    input.classList.remove('is-invalid');
}
function attachAutoClear(input) {
    const eventName = input.tagName === 'SELECT' ? 'change' : 'input';
    input.addEventListener(eventName, () => clearInvalid(input));
}
const taskForm = getEl('taskForm');
const editTaskForm = getEl('editTaskForm');
const columns = document.querySelectorAll('.kanban-column');
function getAddFormFields() {
    return {
        title: getEl('taskTitle'),
        priority: getEl('taskPriority'),
        dueDate: getEl('taskDueDate'),
        description: getEl('taskDesc'),
    };
}
function getEditFormFields() {
    return {
        title: getEl('editTaskTitle'),
        priority: getEl('editTaskPriority'),
        dueDate: getEl('editTaskDueDate'),
        description: getEl('editTaskDesc'),
    };
}
function getTasks() {
    const tasksJSON = localStorage.getItem(STORAGE_KEY);
    return tasksJSON ? JSON.parse(tasksJSON) : [];
}
function saveTasks(tasks) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}
function formatTaskDate(dateString) {
    if (!dateString)
        return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
function getTimeAgo(timestamp) {
    const diffInSeconds = Math.floor((Date.now() - timestamp) / 1000);
    if (diffInSeconds < 60)
        return 'Just now';
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60)
        return `${diffInMinutes}m ago`;
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24)
        return `${diffInHours}h ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays}d ago`;
}
function showToast() {
    const toast = document.getElementById('toastNotification');
    if (!toast)
        return;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}
function validateTaskForm(fields) {
    clearInvalid(fields.title);
    clearInvalid(fields.dueDate);
    if (fields.title.value.trim() === '') {
        markInvalid(fields.title);
        fields.title.focus();
        return false;
    }
    if (fields.dueDate.value) {
        const selectedDate = new Date(fields.dueDate.value);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (selectedDate < today) {
            markInvalid(fields.dueDate);
            fields.dueDate.focus();
            return false;
        }
    }
    return true;
}
function addTask(e) {
    e.preventDefault();
    const fields = getAddFormFields();
    if (!validateTaskForm(fields))
        return;
    const newTask = {
        id: Date.now().toString(),
        title: fields.title.value.trim(),
        priority: fields.priority.value,
        dueDate: fields.dueDate.value,
        description: fields.description.value.trim(),
        status: 'todo',
        createdAt: Date.now(),
    };
    const tasks = getTasks();
    tasks.push(newTask);
    saveTasks(tasks);
    taskForm.reset();
    clearInvalid(fields.title);
    clearInvalid(fields.dueDate);
    bootstrap.Modal.getInstance(getEl('addTaskModal'))?.hide();
    renderTasks();
    showToast();
}
function deleteTask(taskId) {
    const tasks = getTasks().filter(task => task.id !== taskId);
    saveTasks(tasks);
    renderTasks();
}
function updateTaskStatus(taskId, newStatus) {
    const tasks = getTasks();
    const task = tasks.find(t => t.id === taskId);
    if (!task)
        return;
    task.status = newStatus;
    saveTasks(tasks);
    renderTasks();
}
function openEditModal(taskId) {
    const task = getTasks().find(t => t.id === taskId);
    if (!task)
        return;
    editingTaskId = taskId;
    const fields = getEditFormFields();
    fields.title.value = task.title;
    fields.priority.value = task.priority;
    fields.dueDate.value = task.dueDate || '';
    fields.description.value = task.description || '';
    new bootstrap.Modal(getEl('editTaskModal')).show();
}
function saveEditedTask(e) {
    e.preventDefault();
    if (!editingTaskId)
        return;
    const fields = getEditFormFields();
    if (!validateTaskForm(fields))
        return;
    const tasks = getTasks();
    const task = tasks.find(t => t.id === editingTaskId);
    if (task) {
        task.title = fields.title.value.trim();
        task.priority = fields.priority.value;
        task.dueDate = fields.dueDate.value;
        task.description = fields.description.value.trim();
        saveTasks(tasks);
        renderTasks();
    }
    bootstrap.Modal.getInstance(getEl('editTaskModal'))?.hide();
    editingTaskId = null;
}
function buildActionButtonsHtml(task) {
    return STATUS_ACTIONS[task.status]
        .map(action => `
            <button class="btn-action ${action.className}" data-action="status" data-status="${action.status}">
                <i class="fa-solid ${action.icon}"></i> ${action.label}
            </button>
        `)
        .join('');
}
function buildTaskCardHtml(task, index) {
    const displayId = `#${String(index + 1).padStart(3, '0')}`;
    const doneBadge = task.status === 'completed'
        ? `<span class="badge-done"><i class="fa-solid fa-check"></i> DONE</span>`
        : '';
    return `
        <div class="task-header">
            <span class="task-id">
                <i class="fa-solid fa-circle" style="color: ${STATUS_COLORS[task.status]}; font-size: 8px;"></i>
                ${displayId}
            </span>
            <div class="task-header-actions">
                <button class="btn-icon btn-edit" data-action="edit" title="Edit Task">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button class="btn-icon btn-delete" data-action="delete" title="Delete Task">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </div>
        </div>

        <h5 class="task-title ${task.status === 'completed' ? 'completed-text' : ''}">${task.title}</h5>
        ${task.description ? `<p class="task-desc">${task.description}</p>` : ''}

        <div class="task-badges">
            <span class="badge-priority badge-${task.priority.toLowerCase()}">
                <i class="fa-solid fa-circle"></i> ${task.priority.toUpperCase()}
            </span>
            ${doneBadge}
        </div>

        <div class="task-meta">
            ${task.dueDate ? `<span><i class="fa-regular fa-calendar"></i> ${formatTaskDate(task.dueDate)}</span>` : ''}
            <span><i class="fa-regular fa-clock"></i> ${task.createdAt ? getTimeAgo(task.createdAt) : 'Just now'}</span>
        </div>

        <div class="task-actions">
            ${buildActionButtonsHtml(task)}
        </div>
    `;
}
function createTaskCardElement(task, index) {
    const taskEl = document.createElement('div');
    taskEl.className = 'task-card';
    taskEl.draggable = true;
    taskEl.id = task.id;
    taskEl.innerHTML = buildTaskCardHtml(task, index);
    taskEl.addEventListener('dragstart', () => {
        draggedTaskId = task.id;
        taskEl.classList.add('dragging');
    });
    taskEl.addEventListener('dragend', () => {
        draggedTaskId = null;
        taskEl.classList.remove('dragging');
    });
    taskEl.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]');
        if (!target)
            return;
        const action = target.dataset.action;
        if (action === 'edit') {
            openEditModal(task.id);
        }
        else if (action === 'delete') {
            deleteTask(task.id);
        }
        else if (action === 'status' && target.dataset.status) {
            updateTaskStatus(task.id, target.dataset.status);
        }
    });
    return taskEl;
}
function renderEmptyState(column) {
    column.innerHTML = `
        <div class="empty-state">
            <i class="fa-solid fa-folder-open"></i>
            <h6>No tasks yet</h6>
            <small>Click + to add one</small>
        </div>
    `;
}
function updateColumnCount(status, count) {
    const countElement = document.getElementById(`${status}-count`);
    if (countElement) {
        countElement.textContent = `${count} ${count === 1 ? 'task' : 'tasks'}`;
    }
}
function renderTasks() {
    const tasks = getTasks();
    columns.forEach(column => {
        column.innerHTML = '';
        const status = column.getAttribute('data-status');
        const columnTasks = tasks.filter(t => t.status === status);
        updateColumnCount(status, columnTasks.length);
        if (columnTasks.length === 0) {
            renderEmptyState(column);
            return;
        }
        columnTasks.forEach((task, index) => {
            column.appendChild(createTaskCardElement(task, index));
        });
    });
}
columns.forEach(column => {
    column.addEventListener('dragover', (e) => e.preventDefault());
    column.addEventListener('drop', (e) => {
        e.preventDefault();
        const newStatus = column.getAttribute('data-status');
        if (draggedTaskId && newStatus) {
            updateTaskStatus(draggedTaskId, newStatus);
        }
    });
});
taskForm.addEventListener('submit', addTask);
editTaskForm.addEventListener('submit', saveEditedTask);
document.addEventListener('DOMContentLoaded', () => {
    renderTasks();
    const todayStr = new Date().toISOString().split('T')[0];
    const taskDueDate = getEl('taskDueDate');
    const editTaskDueDate = getEl('editTaskDueDate');
    taskDueDate.min = todayStr;
    editTaskDueDate.min = todayStr;
    attachAutoClear(getEl('taskTitle'));
    attachAutoClear(taskDueDate);
    attachAutoClear(getEl('editTaskTitle'));
    attachAutoClear(editTaskDueDate);
});
//# sourceMappingURL=main.js.map