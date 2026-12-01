<script>
    import {
        createProject,
        createSampleProject,
        calculateSchedule,
        calculateResourceWorkload,
        calculateProjectSummary,
        addDays,
        dateToDay,
        today
    } from './projectManager/engine.js';

    const STORAGE_KEY =
        'softwareDeliveryFactory.projectManager.v1';

    const ROW_HEIGHT = 36;
    const HEADER_HEIGHT = 44;

    const zoomLevels = [
        { name: 'Overview', width: 8 },
        { name: 'Normal', width: 20 },
        { name: 'Detailed', width: 44 }
    ];

    const views = [
        'Gantt Chart',
        'Resources',
        'Project Summary'
    ];

    let storageMessage = $state('');
    let storageBlocked = $state(false);
    let error = $state('');
    let notice = $state('');

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function loadProject() {
        let saved;

        try {
            saved = localStorage.getItem(STORAGE_KEY);
        } catch {
            storageMessage =
                'Local storage is unavailable. Export your project to preserve it.';

            return createSampleProject();
        }

        if (saved !== null) {
            try {
                const data = JSON.parse(saved);

                calculateSchedule(data);

                return data;
            } catch {
                storageBlocked = true;

                storageMessage =
                    'Saved project data is invalid. Automatic saving is disabled to protect the original data.';

                return createSampleProject();
            }
        }

        const sample = createSampleProject();

        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(sample)
            );
        } catch {
            storageMessage =
                'Unable to save locally. JSON export remains available.';
        }

        return sample;
    }

    let data = $state(loadProject());

    let project = $derived(data.project);

    let schedule = $derived(
        calculateSchedule(data)
    );

    let workload = $derived(
        calculateResourceWorkload(data, schedule)
    );

    let summary = $derived(
        calculateProjectSummary(data, schedule, workload)
    );

    let view = $state('Gantt Chart');

    let selectedTaskId = $state(null);
    let selectedResourceId = $state(null);

    let showCritical = $state(true);
    let zoom = $state(1);

    let editor = $state(null);
    let draft = $state(null);

    let fileInput = $state(null);

    let selectedTask = $derived(
        schedule.tasks.find(
            task => task.id === selectedTaskId
        )
    );

    let selectedResource = $derived(
        workload.resources.find(
            resource => resource.id === selectedResourceId
        )
    );

    let dayWidth = $derived(
        zoomLevels[zoom].width
    );

    let timelineDays = $derived(
        Math.max(14, schedule.duration + 2)
    );

    let chartWidth = $derived(
        timelineDays * dayWidth
    );

    let chartHeight = $derived(
        Math.max(ROW_HEIGHT, schedule.tasks.length * ROW_HEIGHT)
    );

    let todayOffset = $derived(
        dateToDay(today()) - dateToDay(project.startDate)
    );

    let taskRows = $derived(
        new Map(
            schedule.tasks.map(
                (task, index) => [
                    task.id,
                    { ...task, index }
                ]
            )
        )
    );

    let dependencyLines = $derived(
        schedule.tasks.flatMap(task =>
            task.predecessors.map(predecessor => ({
                from: taskRows.get(predecessor),
                to: taskRows.get(task.id)
            }))
        )
    );

    function makeHeaders(startDate, days, level) {
        const headers = [];

        let offset = 0;

        while (offset < days) {
            const date = addDays(startDate, offset);

            let span = 1;
            let label = date.slice(8);

            if (level === 1) {
                const weekday = new Date(
                    `${date}T00:00:00Z`
                ).getUTCDay();

                span = 7 - ((weekday + 6) % 7);
                label = date.slice(5);
            }

            if (level === 0) {
                const current = new Date(
                    `${date}T00:00:00Z`
                );

                const nextMonth = new Date(current);

                nextMonth.setUTCDate(1);

                nextMonth.setUTCMonth(
                    nextMonth.getUTCMonth() + 1
                );

                span =
                    (nextMonth.getTime() -
                        current.getTime()) / 86400000;

                label = current.toLocaleDateString(
                    'en',
                    {
                        month: 'short',
                        year: 'numeric',
                        timeZone: 'UTC'
                    }
                );
            }

            span = Math.min(span, days - offset);

            headers.push({
                offset,
                span,
                label,
                date
            });

            offset += span;
        }

        return headers;
    }

    let headers = $derived(
        makeHeaders(
            project.startDate,
            timelineDays,
            zoom
        )
    );

    function number(value) {
        return Number(value).toLocaleString(
            undefined,
            {
                maximumFractionDigits: 2
            }
        );
    }

    function money(value) {
        return `${project.currency} ${number(value)}`;
    }

    function nextId(items) {
        return items.reduce(
            (largest, item) => Math.max(largest, item.id),
            0
        ) + 1;
    }

    function persistProject() {
        if (storageBlocked) return;

        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(data)
            );

            storageMessage = '';
        } catch {
            storageMessage =
                'Local saving failed. Export your project to preserve your changes.';
        }
    }

    function clearMessages() {
        error = '';
        notice = '';
    }

    function reportError(exception) {
        error = exception instanceof Error
            ? exception.message
            : String(exception);
    }

    function commitProject(candidate, message = '') {
        try {
            calculateSchedule(candidate);

            data = candidate;

            persistProject();

            error = '';
            notice = message;

            return true;
        } catch (exception) {
            reportError(exception);

            return false;
        }
    }

    function replaceProject(candidate) {
        clearMessages();

        try {
            calculateSchedule(candidate);

            if (!window.confirm(
                'Replace the current project? Export it first if you need a backup.'
            )) {
                return false;
            }

            if (storageBlocked) {
                if (!window.confirm(
                    'Replace the invalid data currently held in local storage?'
                )) {
                    return false;
                }

                storageBlocked = false;
            }

            if (commitProject(candidate, 'Project loaded.')) {
                selectedTaskId = null;
                selectedResourceId = null;
                editor = null;
                draft = null;
                view = 'Gantt Chart';

                return true;
            }
        } catch (exception) {
            reportError(exception);
        }

        return false;
    }

    function newProject() {
        replaceProject(createProject());
    }

    function loadSample() {
        replaceProject(createSampleProject());
    }

    function openProjectProperties() {
        clearMessages();

        draft = {
            name: project.name,
            description: project.description,
            startDate: project.startDate,
            currency: project.currency
        };

        editor = 'project';
    }

    function openTask(task = null, milestone = false) {
        clearMessages();

        draft = task
            ? clone(task)
            : {
                id: nextId(project.tasks),
                name: milestone ? 'New Milestone' : 'New Task',
                duration: milestone ? 0 : 1,
                predecessors: [],
                progress: 0,
                assignments: [],
                notes: ''
            };

        editor = 'task';
    }

    function editSelectedTask() {
        const task = project.tasks.find(
            item => item.id === selectedTaskId
        );

        if (task) openTask(task);
    }

    function deleteSelectedTask() {
        if (!selectedTask) return;

        clearMessages();

        const dependentTasks = project.tasks.filter(
            task => task.predecessors.includes(selectedTaskId)
        );

        const message = dependentTasks.length > 0
            ? `Delete "${selectedTask.name}" and remove its dependency relationships?`
            : `Delete "${selectedTask.name}"?`;

        if (!window.confirm(message)) return;

        const candidate = clone(data);

        candidate.project.tasks =
            candidate.project.tasks
                .filter(task => task.id !== selectedTaskId)
                .map(task => ({
                    ...task,
                    predecessors: task.predecessors.filter(
                        id => id !== selectedTaskId
                    )
                }));

        if (commitProject(candidate, 'Task deleted.')) {
            selectedTaskId = null;
        }
    }

    function togglePredecessor(id, checked) {
        draft.predecessors = checked
            ? [...draft.predecessors, id]
            : draft.predecessors.filter(
                predecessor => predecessor !== id
            );
    }

    function toggleAssignment(id, checked) {
        draft.assignments = checked
            ? [
                ...draft.assignments,
                {
                    resourceId: id,
                    allocation: 100
                }
            ]
            : draft.assignments.filter(
                assignment => assignment.resourceId !== id
            );
    }

    function changeAllocation(id, value) {
        draft.assignments = draft.assignments.map(
            assignment =>
                assignment.resourceId === id
                    ? { ...assignment, allocation: value }
                    : assignment
        );
    }

    function openResource(resource = null) {
        clearMessages();

        draft = resource
            ? clone(resource)
            : {
                id: nextId(project.resources),
                name: 'New Resource',
                type: 'person',
                hourlyRate: 0,
                dailyCapacity: 8,
                notes: ''
            };

        editor = 'resource';
    }

    function editSelectedResource() {
        const resource = project.resources.find(
            item => item.id === selectedResourceId
        );

        if (resource) openResource(resource);
    }

    function deleteSelectedResource() {
        if (!selectedResource) return;

        clearMessages();

        const message =
            selectedResource.assignedTasks.length > 0
                ? `Delete "${selectedResource.name}" and remove all associated assignments?`
                : `Delete "${selectedResource.name}"?`;

        if (!window.confirm(message)) return;

        const candidate = clone(data);

        candidate.project.resources =
            candidate.project.resources.filter(
                resource =>
                    resource.id !== selectedResourceId
            );

        candidate.project.tasks =
            candidate.project.tasks.map(task => ({
                ...task,
                assignments: task.assignments.filter(
                    assignment =>
                        assignment.resourceId !== selectedResourceId
                )
            }));

        if (commitProject(candidate, 'Resource deleted.')) {
            selectedResourceId = null;
        }
    }

    function saveEditor(event) {
        event.preventDefault();

        clearMessages();

        const candidate = clone(data);

        if (editor === 'project') {
            Object.assign(
                candidate.project,
                clone(draft)
            );

            candidate.project.currency =
                candidate.project.currency.toUpperCase();
        }

        if (editor === 'task') {
            const task = clone(draft);

            const index =
                candidate.project.tasks.findIndex(
                    item => item.id === task.id
                );

            if (index >= 0) {
                candidate.project.tasks[index] = task;
            } else {
                candidate.project.tasks.push(task);
            }
        }

        if (editor === 'resource') {
            const resource = clone(draft);

            const index =
                candidate.project.resources.findIndex(
                    item => item.id === resource.id
                );

            if (index >= 0) {
                candidate.project.resources[index] = resource;
            } else {
                candidate.project.resources.push(resource);
            }
        }

        if (commitProject(candidate, 'Changes saved in memory.')) {
            if (editor === 'task') {
                selectedTaskId = draft.id;
            }

            if (editor === 'resource') {
                selectedResourceId = draft.id;
            }

            editor = null;
            draft = null;
        }
    }

    function cancelEditor() {
        editor = null;
        draft = null;
        error = '';
    }

    function resourceNames(task) {
        return task.assignments.map(assignment => {
            const resource = project.resources.find(
                item => item.id === assignment.resourceId
            );

            return `${resource.name} (${assignment.allocation}%)`;
        }).join(', ') || '—';
    }

    async function importProject(event) {
        clearMessages();

        const input = event.currentTarget;
        const file = input.files?.[0];

        if (!file) return;

        try {
            const candidate = JSON.parse(
                await file.text()
            );

            replaceProject(candidate);
        } catch (exception) {
            reportError(exception);
        } finally {
            input.value = '';
        }
    }

    function exportProject() {
        clearMessages();

        try {
            const content = JSON.stringify(
                data,
                null,
                2
            );

            const blob = new Blob(
                [content],
                { type: 'application/json' }
            );

            const url = URL.createObjectURL(blob);

            const link = document.createElement('a');

            const filename = project.name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '');

            link.href = url;

            link.download =
                `project-manager-${filename || 'project'}.json`;

            document.body.appendChild(link);

            link.click();
            link.remove();

            setTimeout(
                () => URL.revokeObjectURL(url),
                1000
            );

            notice = 'Project exported.';
        } catch (exception) {
            reportError(exception);
        }
    }

    function dependencyPath(from, to, width) {
        const x1 = from.EF * width;
        const x2 = to.ES * width;

        const y1 =
            from.index * ROW_HEIGHT +
            ROW_HEIGHT / 2;

        const y2 =
            to.index * ROW_HEIGHT +
            ROW_HEIGHT / 2;

        const middle = x1 + 6;

        return [
            `M ${x1} ${y1}`,
            `H ${middle}`,
            `V ${y2}`,
            `H ${x2}`
        ].join(' ');
    }

    function criticalDependency(from, to) {
        return showCritical &&
            from.critical &&
            to.critical &&
            from.EF === to.ES;
    }
</script>

<div class="project-manager">

    <div class="toolbar">
        <button onclick={newProject}>
            New
        </button>

        <button onclick={() => fileInput?.click()}>
            Open
        </button>

        <button onclick={exportProject}>
            Export
        </button>

        <button onclick={loadSample}>
            Sample Project
        </button>

        <input
            type="file"
            accept=".json,application/json"
            bind:this={fileInput}
            onchange={importProject}
            hidden
        />
    </div>

    <div class="project-properties">
        <div>
            <strong>{project.name}</strong>

            <div class="muted">
                Start: {project.startDate}
                · Finish: {summary.finishDate}
            </div>
        </div>

        <button onclick={openProjectProperties}>
            Project Properties
        </button>
    </div>

    <nav
        class="view-tabs"
        aria-label="Project Manager views"
    >
        {#each views as item}
            <button
                class:active={view === item}
                aria-pressed={view === item}
                onclick={() => view = item}
            >
                {item}
            </button>
        {/each}
    </nav>

    {#if storageMessage}
        <div class="message warning" role="status">
            {storageMessage}
        </div>
    {/if}

    {#if error}
        <div class="message error" role="alert">
            {error}
        </div>
    {/if}

    {#if notice}
        <div class="message" role="status">
            {notice}
        </div>
    {/if}

    {#if editor && draft}
        <form
            class="editor"
            onsubmit={saveEditor}
        >
            <h3>
                {editor === 'project'
                    ? 'Project Properties'
                    : editor === 'task'
                        ? 'Task Editor'
                        : 'Resource Editor'}
            </h3>

            <div class="fields">

                <label>
                    Name

                    <input
                        required
                        bind:value={draft.name}
                    />
                </label>

                {#if editor === 'project'}

                    <label>
                        Start date

                        <input
                            required
                            type="date"
                            bind:value={draft.startDate}
                        />
                    </label>

                    <label>
                        Currency code

                        <input
                            required
                            maxlength="3"
                            bind:value={draft.currency}
                        />
                    </label>

                    <label class="wide">
                        Description

                        <textarea
                            rows="2"
                            bind:value={draft.description}
                        ></textarea>
                    </label>

                {:else if editor === 'task'}

                    <label>
                        Duration (calendar days)

                        <input
                            required
                            type="number"
                            min="0"
                            step="1"
                            bind:value={draft.duration}
                        />
                    </label>

                    <label>
                        Completion (%)

                        {#if draft.duration === 0}
                            <select bind:value={draft.progress}>
                                <option value={0}>
                                    0%
                                </option>

                                <option value={100}>
                                    100%
                                </option>
                            </select>
                        {:else}
                            <input
                                required
                                type="number"
                                min="0"
                                max="100"
                                step="any"
                                bind:value={draft.progress}
                            />
                        {/if}
                    </label>

                    <fieldset class="wide">
                        <legend>Predecessors</legend>

                        <div class="selection-list">
                            {#each project.tasks.filter(
                                task => task.id !== draft.id
                            ) as task}
                                <label class="check">
                                    <input
                                        type="checkbox"
                                        checked={draft.predecessors.includes(task.id)}
                                        onchange={(event) =>
                                            togglePredecessor(
                                                task.id,
                                                event.currentTarget.checked
                                            )
                                        }
                                    />

                                    {task.id}. {task.name}
                                </label>
                            {:else}
                                <span class="muted">
                                    No available predecessors.
                                </span>
                            {/each}
                        </div>
                    </fieldset>

                    <fieldset class="wide">
                        <legend>Resource assignments</legend>

                        <div class="selection-list">
                            {#each project.resources as resource}
                                {@const assignment =
                                    draft.assignments.find(
                                        item =>
                                            item.resourceId === resource.id
                                    )}

                                <div class="assignment-row">
                                    <label class="check">
                                        <input
                                            type="checkbox"
                                            checked={Boolean(assignment)}
                                            onchange={(event) =>
                                                toggleAssignment(
                                                    resource.id,
                                                    event.currentTarget.checked
                                                )
                                            }
                                        />

                                        {resource.name}
                                    </label>

                                    {#if assignment}
                                        <input
                                            type="number"
                                            min="0.01"
                                            max="100"
                                            step="any"
                                            required
                                            aria-label={`Allocation percentage for ${resource.name}`}
                                            value={assignment.allocation}
                                            oninput={(event) =>
                                                changeAllocation(
                                                    resource.id,
                                                    event.currentTarget.valueAsNumber
                                                )
                                            }
                                        />

                                        <span>%</span>
                                    {/if}
                                </div>
                            {:else}
                                <span class="muted">
                                    Create resources in the Resources view.
                                </span>
                            {/each}
                        </div>
                    </fieldset>

                    <label class="wide">
                        Notes

                        <textarea
                            rows="2"
                            bind:value={draft.notes}
                        ></textarea>
                    </label>

                {:else if editor === 'resource'}

                    <label>
                        Type

                        <select bind:value={draft.type}>
                            <option value="person">
                                Person
                            </option>

                            <option value="equipment">
                                Equipment
                            </option>
                        </select>
                    </label>

                    <label>
                        Hourly rate ({project.currency})

                        <input
                            required
                            type="number"
                            min="0"
                            step="any"
                            bind:value={draft.hourlyRate}
                        />
                    </label>

                    <label>
                        Daily capacity (hours)

                        <input
                            required
                            type="number"
                            min="0.01"
                            max="24"
                            step="any"
                            bind:value={draft.dailyCapacity}
                        />
                    </label>

                    <label class="wide">
                        Notes

                        <textarea
                            rows="2"
                            bind:value={draft.notes}
                        ></textarea>
                    </label>

                {/if}
            </div>

            <div class="toolbar editor-actions">
                <button
                    type="submit"
                    class="primary"
                >
                    Save
                </button>

                <button
                    type="button"
                    onclick={cancelEditor}
                >
                    Cancel
                </button>
            </div>
        </form>
    {/if}

    {#if view === 'Gantt Chart'}

        <div class="toolbar">
            <button onclick={() => openTask()}>
                + Task
            </button>

            <button
                disabled={!selectedTask}
                onclick={editSelectedTask}
            >
                Edit
            </button>

            <button
                disabled={!selectedTask}
                onclick={deleteSelectedTask}
            >
                Delete
            </button>

            <button onclick={() => openTask(null, true)}>
                + Milestone
            </button>

            <label class="check">
                <input
                    type="checkbox"
                    bind:checked={showCritical}
                />

                Critical Path
            </label>

            <div class="zoom-controls">
                <button
                    disabled={zoom === 0}
                    aria-label="Zoom out"
                    onclick={() => zoom--}
                >
                    −
                </button>

                <span>{zoomLevels[zoom].name}</span>

                <button
                    disabled={zoom === zoomLevels.length - 1}
                    aria-label="Zoom in"
                    onclick={() => zoom++}
                >
                    +
                </button>
            </div>
        </div>

        <div class="gantt-legend">
            <span class="legend-item">
                <i class="legend-blue"></i>
                Scheduled
            </span>

            <span class="legend-item">
                <i class="legend-green"></i>
                Completed
            </span>

            <span class="legend-item">
                <i class="legend-red"></i>
                Critical
            </span>

            <span class="legend-item">
                <i class="legend-purple"></i>
                Milestone
            </span>

            <span class="legend-item">
                <i class="legend-amber"></i>
                Conflict
            </span>
        </div>

        <div class="gantt-scroll">
            <div class="gantt-layout">

                <table class="task-table">
                    <colgroup>
                        <col style="width: 40px" />
                        <col style="width: 170px" />
                        <col style="width: 50px" />
                        <col style="width: 96px" />
                        <col style="width: 96px" />
                        <col style="width: 65px" />
                        <col style="width: 60px" />
                        <col style="width: 150px" />
                    </colgroup>

                    <thead>
                        <tr style:height={`${HEADER_HEIGHT}px`}>
                            <th>ID</th>
                            <th>Task Name</th>
                            <th>Dur.</th>
                            <th>Start</th>
                            <th>Finish</th>
                            <th>Pred.</th>
                            <th>Done</th>
                            <th>Resources</th>
                        </tr>
                    </thead>

                    <tbody>
                        {#each schedule.tasks as task (task.id)}
                            <tr
                                class:selected={selectedTaskId === task.id}
                                style:height={`${ROW_HEIGHT}px`}
                            >
                                <td>{task.id}</td>

                                <td>
                                    <button
                                        class="task-name"
                                        title={task.name}
                                        aria-pressed={selectedTaskId === task.id}
                                        onclick={() => selectedTaskId = task.id}
                                        ondblclick={() => openTask(
                                            project.tasks.find(
                                                item => item.id === task.id
                                            )
                                        )}
                                    >
                                        {task.name}
                                    </button>
                                </td>

                                <td>{task.duration}d</td>
                                <td>{task.startDate}</td>
                                <td>{task.finishDate}</td>

                                <td
                                    title={task.predecessors.join(', ')}
                                >
                                    {task.predecessors.join(', ') || '—'}
                                </td>

                                <td>{number(task.progress)}%</td>

                                <td title={resourceNames(task)}>
                                    {#if workload.conflictingTaskIds.has(task.id)}
                                        <span
                                            class="conflict-text"
                                            title="Resource allocation conflict"
                                        >
                                            ⚠
                                        </span>
                                    {/if}

                                    {resourceNames(task)}
                                </td>
                            </tr>
                        {:else}
                            <tr style:height={`${ROW_HEIGHT}px`}>
                                <td colspan="8">
                                    No tasks. Select + Task to begin.
                                </td>
                            </tr>
                        {/each}
                    </tbody>
                </table>

                <div
                    class="timeline"
                    style:width={`${chartWidth}px`}
                >
                    <div
                        class="timeline-header"
                        style:height={`${HEADER_HEIGHT}px`}
                    >
                        {#each headers as header}
                            <div
                                class="date-header"
                                style:left={`${header.offset * dayWidth}px`}
                                style:width={`${header.span * dayWidth}px`}
                                title={header.date}
                            >
                                {header.label}
                            </div>
                        {/each}
                    </div>

                    <div
                        class="timeline-body"
                        style:height={`${chartHeight}px`}
                    >
                        {#each headers as header}
                            <div
                                class="grid-line"
                                style:left={`${header.offset * dayWidth}px`}
                            ></div>
                        {/each}

                        {#each schedule.tasks as task, index (task.id)}
                            <div
                                class="gantt-row"
                                class:selected={selectedTaskId === task.id}
                                style:top={`${index * ROW_HEIGHT}px`}
                                style:height={`${ROW_HEIGHT}px`}
                            >
                                {#if task.duration === 0}

                                    <button
                                        class="milestone"
                                        class:critical={showCritical && task.critical}
                                        class:completed={task.progress === 100}
                                        style:left={`${task.ES * dayWidth}px`}
                                        title={`${task.name} — ${task.finishDate} — ${task.progress}%${task.critical ? ' — Critical' : ''}`}
                                        aria-label={`Milestone ${task.name}, ${task.progress}% complete`}
                                        aria-pressed={selectedTaskId === task.id}
                                        onclick={() => selectedTaskId = task.id}
                                    ></button>

                                {:else}

                                    <button
                                        class="task-bar"
                                        class:critical={showCritical && task.critical}
                                        class:conflicted={workload.conflictingTaskIds.has(task.id)}
                                        style:left={`${task.ES * dayWidth}px`}
                                        style:width={`${task.duration * dayWidth}px`}
                                        title={`${task.name} | ${task.duration}d | ${task.progress}% | Float: ${task.float}d${task.critical ? ' | Critical' : ''}`}
                                        aria-label={`${task.name}, ${task.duration} days, ${task.progress}% complete${task.critical ? ', critical task' : ''}`}
                                        aria-pressed={selectedTaskId === task.id}
                                        onclick={() => selectedTaskId = task.id}
                                    >
                                        <span
                                            class="bar-progress"
                                            style:width={`${task.progress}%`}
                                        ></span>

                                        <span class="bar-label">
                                            {number(task.progress)}%
                                        </span>
                                    </button>

                                {/if}
                            </div>
                        {/each}

                        <svg
                            class="dependency-layer"
                            width={chartWidth}
                            height={chartHeight}
                            aria-hidden="true"
                        >
                            <defs>
                                <marker
                                    id="pm-arrow"
                                    markerWidth="6"
                                    markerHeight="6"
                                    refX="5"
                                    refY="3"
                                    orient="auto"
                                >
                                    <path
                                        d="M0 0 L6 3 L0 6 Z"
                                        fill="#94A3B8"
                                    />
                                </marker>

                                <marker
                                    id="pm-critical-arrow"
                                    markerWidth="6"
                                    markerHeight="6"
                                    refX="5"
                                    refY="3"
                                    orient="auto"
                                >
                                    <path
                                        d="M0 0 L6 3 L0 6 Z"
                                        fill="#DC2626"
                                    />
                                </marker>
                            </defs>

                            {#each dependencyLines as line}
                                {@const critical =
                                    criticalDependency(
                                        line.from,
                                        line.to
                                    )}

                                <path
                                    d={dependencyPath(
                                        line.from,
                                        line.to,
                                        dayWidth
                                    )}
                                    fill="none"
                                    stroke={critical
                                        ? '#DC2626'
                                        : '#94A3B8'}
                                    stroke-width={critical ? 1.8 : 1.2}
                                    marker-end={critical
                                        ? 'url(#pm-critical-arrow)'
                                        : 'url(#pm-arrow)'}
                                />
                            {/each}
                        </svg>

                        {#if todayOffset >= 0 && todayOffset < timelineDays}
                            <div
                                class="today-line"
                                style:left={`${todayOffset * dayWidth}px`}
                                title={`Today: ${today()}`}
                            ></div>
                        {/if}
                    </div>
                </div>

            </div>
        </div>

        {#if selectedTask}
            <div class="task-details">
                <strong>{selectedTask.name}</strong>

                <span>
                    {selectedTask.critical
                        ? 'Critical task'
                        : 'Noncritical task'}
                </span>

                <span>
                    Float: {selectedTask.float}d
                </span>

                <span>
                    Work: {number(selectedTask.work)}h
                </span>

                <span>
                    Cost: {money(selectedTask.cost)}
                </span>

                {#if workload.conflictingTaskIds.has(selectedTask.id)}
                    <span class="conflict-text">
                        Resource allocation conflict
                    </span>
                {/if}
            </div>
        {/if}

    {:else if view === 'Resources'}

        <div class="toolbar">
            <button onclick={() => openResource()}>
                + Resource
            </button>

            <button
                disabled={!selectedResource}
                onclick={editSelectedResource}
            >
                Edit
            </button>

            <button
                disabled={!selectedResource}
                onclick={deleteSelectedResource}
            >
                Delete
            </button>
        </div>

        <div class="table-scroll">
            <table class="resource-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Name</th>
                        <th>Type</th>
                        <th>Hourly Rate</th>
                        <th>Capacity</th>
                        <th>Assigned Tasks</th>
                        <th>Work</th>
                        <th>Cost</th>
                        <th>Allocation</th>
                    </tr>
                </thead>

                <tbody>
                    {#each workload.resources as resource (resource.id)}
                        <tr
                            class:selected={selectedResourceId === resource.id}
                        >
                            <td>{resource.id}</td>

                            <td>
                                <button
                                    class="task-name"
                                    aria-pressed={selectedResourceId === resource.id}
                                    onclick={() =>
                                        selectedResourceId = resource.id}
                                    ondblclick={() =>
                                        openResource(
                                            project.resources.find(
                                                item => item.id === resource.id
                                            )
                                        )}
                                >
                                    {resource.name}
                                </button>
                            </td>

                            <td>{resource.type}</td>

                            <td>
                                {money(resource.hourlyRate)}
                            </td>

                            <td>
                                {number(resource.dailyCapacity)}h/day
                            </td>

                            <td>
                                {resource.assignedTasks.join(', ') || '—'}
                            </td>

                            <td>
                                {number(resource.work)}h
                            </td>

                            <td>
                                {money(resource.cost)}
                            </td>

                            <td>
                                {#if resource.conflicts.length}
                                    <span class="conflict-text">
                                        ⚠ Conflict
                                    </span>
                                {:else}
                                    Normal
                                {/if}
                            </td>
                        </tr>
                    {:else}
                        <tr>
                            <td colspan="9">
                                No resources registered.
                            </td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>

        <div class="section-content">
            <h3>Resource Allocation Conflicts</h3>

            {#if workload.conflictCount === 0}
                <p>No resource allocation conflicts detected.</p>
            {:else}
                {#each workload.resources as resource}
                    {#each resource.conflicts as conflict}
                        <div class="conflict-entry">
                            <strong>{resource.name}</strong>

                            <span>
                                {conflict.startDate}
                                — {conflict.finishDate}
                            </span>

                            <span>
                                {number(conflict.dailyHours)}h required /
                                {number(conflict.capacity)}h available per day
                            </span>

                            <strong class="conflict-text">
                                {number(
                                    conflict.dailyHours /
                                    conflict.capacity * 100
                                )}% allocated
                            </strong>
                        </div>
                    {/each}
                {/each}

                <p class="muted">
                    Resource conflicts do not modify the calculated schedule.
                </p>
            {/if}
        </div>

    {:else if view === 'Project Summary'}

        <div class="section-content">
            <h3>{project.name}</h3>

            {#if project.description}
                <p>{project.description}</p>
            {/if}

            <div class="summary-progress">
                <span>
                    Project progress:
                    {number(summary.progress)}%
                </span>

                <progress
                    max="100"
                    value={summary.progress}
                    aria-label="Overall project progress"
                ></progress>
            </div>

            <dl class="summary-grid">
                <div>
                    <dt>Total tasks</dt>
                    <dd>{summary.totalTasks}</dd>
                </div>

                <div>
                    <dt>Completed tasks</dt>
                    <dd>{summary.completedTasks}</dd>
                </div>

                <div>
                    <dt>Remaining tasks</dt>
                    <dd>{summary.remainingTasks}</dd>
                </div>

                <div>
                    <dt>Milestones</dt>
                    <dd>{summary.milestones}</dd>
                </div>

                <div>
                    <dt>Critical tasks</dt>
                    <dd>{summary.criticalTasks}</dd>
                </div>

                <div>
                    <dt>Project start</dt>
                    <dd>{summary.startDate}</dd>
                </div>

                <div>
                    <dt>Project finish</dt>
                    <dd>{summary.finishDate}</dd>
                </div>

                <div>
                    <dt>Project duration</dt>
                    <dd>{summary.duration} days</dd>
                </div>

                <div>
                    <dt>Estimated work</dt>
                    <dd>{number(summary.work)}h</dd>
                </div>

                <div>
                    <dt>Estimated cost</dt>
                    <dd>{money(summary.cost)}</dd>
                </div>

                <div>
                    <dt>Registered resources</dt>
                    <dd>{summary.resources}</dd>
                </div>

                <div>
                    <dt>Allocation conflicts</dt>

                    <dd class:conflict-text={summary.conflicts > 0}>
                        {summary.conflicts}
                    </dd>
                </div>
            </dl>

            <p class="muted">
                Project progress and milestones do not establish
                verification, Formal Acceptance or production
                deployment authorization.
            </p>
        </div>

    {/if}

    <footer class="status-bar">
        <span>Tasks: {summary.totalTasks}</span>
        <span>Duration: {summary.duration}d</span>
        <span>Progress: {number(summary.progress)}%</span>
        <span>Work: {number(summary.work)}h</span>
        <span>Est. Cost: {money(summary.cost)}</span>

        {#if summary.conflicts > 0}
            <span class="conflict-text">
                ⚠ Conflicts: {summary.conflicts}
            </span>
        {/if}
    </footer>
</div>

<style>
    .project-manager {
        --pm-blue: #2563eb;
        --pm-green: #16a34a;
        --pm-red: #dc2626;
        --pm-purple: #9333ea;
        --pm-amber: #d97706;

        min-width: 0;
        font-size: 12px;
        background: var(--desktop-surface);
        color: var(--desktop-text);
    }

    .toolbar,
    .project-properties,
    .view-tabs,
    .status-bar,
    .gantt-legend,
    .task-details {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 7px;
        padding: 9px 12px;
        border-bottom: 1px solid var(--desktop-border);
    }

    .toolbar {
        background: color-mix(
            in srgb,
            var(--desktop-surface) 90%,
            var(--desktop-accent)
        );
    }

    button,
    input:not([type='checkbox']),
    select,
    textarea {
        border: 1px solid var(--desktop-border);
        border-radius: 4px;
        background: var(--desktop-background);
        color: var(--desktop-text);
    }

    button {
        padding: 6px 10px;
        cursor: pointer;
        touch-action: manipulation;
    }

    button:hover:not(:disabled) {
        border-color: var(--desktop-accent);
    }

    button:disabled {
        opacity: 0.45;
        cursor: default;
    }

    button:focus-visible,
    input:focus-visible,
    select:focus-visible,
    textarea:focus-visible {
        outline: 2px solid var(--desktop-accent);
        outline-offset: 2px;
    }

    button.primary,
    .view-tabs button.active {
        background: var(--pm-blue);
        color: white;
        border-color: var(--pm-blue);
    }

    .project-properties {
        justify-content: space-between;
        padding: 12px;
    }

    .project-properties strong {
        font-size: 17px;
    }

    .muted {
        opacity: 0.75;
    }

    .check {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
    }

    .check input {
        accent-color: var(--pm-blue);
    }

    .zoom-controls {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-left: auto;
    }

    .zoom-controls span {
        min-width: 54px;
        text-align: center;
    }

    .message {
        padding: 8px 12px;
        border-bottom: 1px solid var(--desktop-border);
        color: var(--desktop-accent);
        overflow-wrap: anywhere;
    }

    .warning {
        color: #d97706;
    }

    .error {
        color: #ef4444;
    }

    .editor {
        padding: 12px;
        border-bottom: 2px solid var(--desktop-accent);
    }

    h3 {
        font-weight: 600;
        font-size: 14px;
        margin-bottom: 10px;
    }

    .fields {
        display: grid;
        grid-template-columns: repeat(
            auto-fit,
            minmax(min(100%, 210px), 1fr)
        );
        gap: 10px;
    }

    .fields > label {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
    }

    input:not([type='checkbox']),
    textarea,
    select {
        min-width: 0;
        padding: 6px 8px;
    }

    textarea {
        resize: vertical;
    }

    .wide {
        grid-column: 1 / -1;
    }

    fieldset {
        border: 1px solid var(--desktop-border);
        border-radius: 4px;
        padding: 8px;
        min-width: 0;
    }

    legend {
        padding: 0 5px;
    }

    .selection-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 150px;
        overflow: auto;
    }

    .assignment-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
    }

    .assignment-row input[type='number'] {
        width: 75px;
    }

    .editor-actions {
        padding: 10px 0 0;
        background: transparent;
        border: 0;
    }

    .gantt-legend {
        gap: 14px;
        font-size: 11px;
    }

    .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 5px;
    }

    .legend-item i {
        display: inline-block;
        width: 10px;
        height: 10px;
        border-radius: 2px;
    }

    .legend-blue {
        background: var(--pm-blue);
    }

    .legend-green {
        background: var(--pm-green);
    }

    .legend-red {
        background: var(--pm-red);
    }

    .legend-purple {
        background: var(--pm-purple);
    }

    .legend-amber {
        background: var(--pm-amber);
    }

    .gantt-scroll,
    .table-scroll {
        max-width: 100%;
        overflow: auto;
    }

    .gantt-scroll {
        max-height: 390px;
    }

    .gantt-layout {
        display: flex;
        align-items: flex-start;
        width: max-content;
    }

    table {
        border-collapse: separate;
        border-spacing: 0;
        font-variant-numeric: tabular-nums;
    }

    .task-table {
        flex: none;
        width: 727px;
        table-layout: fixed;
    }

    th,
    td {
        padding: 0 7px;
        text-align: left;
        border-right: 1px solid var(--desktop-border);
        border-bottom: 1px solid var(--desktop-border);
    }

    th {
        font-weight: 600;
        background: var(--desktop-background);
    }

    .task-table th,
    .task-table td {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .task-name {
        display: block;
        max-width: 100%;
        border: 0;
        background: transparent;
        text-align: left;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        padding: 4px 0;
    }

    .task-name:hover {
        color: var(--desktop-accent);
    }

    .selected {
        background-color: color-mix(
            in srgb,
            var(--desktop-accent) 18%,
            transparent
        );
    }

    .timeline {
        flex: none;
    }

    .timeline-header {
        position: relative;
        border-bottom: 1px solid var(--desktop-border);
        background: var(--desktop-background);
    }

    .date-header {
        position: absolute;
        top: 0;
        bottom: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        white-space: nowrap;
        border-right: 1px solid var(--desktop-border);
        font-size: 11px;
    }

    .timeline-body {
        position: relative;
        overflow: hidden;
    }

    .grid-line {
        position: absolute;
        top: 0;
        bottom: 0;
        border-left: 1px solid var(--desktop-border);
        pointer-events: none;
    }

    .gantt-row {
        position: absolute;
        left: 0;
        right: 0;
        border-bottom: 1px solid var(--desktop-border);
    }

    .task-bar {
        position: absolute;
        top: 9px;
        height: 18px;
        min-width: 1px;
        overflow: hidden;
        border: 1px solid var(--pm-blue);
        border-radius: 3px;
        background: var(--pm-blue);
        padding: 0;
        z-index: 2;
    }

    .task-bar.critical {
        background: var(--pm-red);
        border-color: var(--pm-red);
    }

    .task-bar.conflicted {
        outline: 2px solid var(--pm-amber);
    }

    .bar-progress {
        position: absolute;
        top: 0;
        bottom: 0;
        left: 0;
        background: var(--pm-green);
    }

    .bar-label {
        position: relative;
        display: block;
        color: white;
        font-size: 10px;
        line-height: 16px;
        white-space: nowrap;
        overflow: hidden;
    }

    .milestone {
        position: absolute;
        top: 12px;
        width: 12px;
        height: 12px;
        padding: 0;
        border: 1px solid var(--pm-purple);
        border-radius: 0;
        background: var(--pm-purple);
        transform: translateX(-50%) rotate(45deg);
        z-index: 3;
    }

    .milestone.completed {
        background: var(--pm-green);
    }

    .milestone.critical {
        outline: 2px solid var(--pm-red);
    }

    .dependency-layer {
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 1;
    }

    .today-line {
        position: absolute;
        top: 0;
        bottom: 0;
        border-left: 2px dashed var(--desktop-accent);
        pointer-events: none;
        z-index: 4;
    }

    .task-details {
        gap: 15px;
        min-height: 36px;
    }

    .conflict-text {
        color: var(--pm-amber);
        font-weight: 600;
    }

    .resource-table {
        width: 100%;
        min-width: 850px;
    }

    .resource-table th,
    .resource-table td {
        padding: 9px;
    }

    .section-content {
        padding: 16px;
    }

    .section-content p {
        margin: 8px 0;
    }

    .conflict-entry {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 16px;
        padding: 10px 0;
        border-bottom: 1px solid var(--desktop-border);
    }

    .summary-progress {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin: 16px 0;
    }

    progress {
        width: 100%;
        height: 14px;
        accent-color: var(--pm-green);
    }

    .summary-grid {
        display: grid;
        grid-template-columns: repeat(
            auto-fit,
            minmax(min(100%, 165px), 1fr)
        );
        gap: 10px;
    }

    .summary-grid > div {
        padding: 12px;
        border: 1px solid var(--desktop-border);
        border-radius: 5px;
        background: var(--desktop-background);
    }

    .summary-grid dt {
        opacity: 0.8;
        margin-bottom: 4px;
    }

    .summary-grid dd {
        font-weight: 600;
        font-size: 17px;
        overflow-wrap: anywhere;
    }

    .status-bar {
        gap: 8px 18px;
        border-top: 1px solid var(--desktop-border);
        border-bottom: 0;
        background: var(--desktop-background);
    }

    @media (max-width: 640px) {
        .toolbar,
        .project-properties,
        .view-tabs,
        .status-bar {
            padding: 8px;
        }

        button {
            min-height: 32px;
        }

        .zoom-controls {
            margin-left: 0;
        }

        .task-bar,
        .milestone,
        .task-name {
            min-height: 0;
        }

        input:not([type='checkbox']),
        textarea,
        select {
            font-size: 16px;
        }
    }
</style>