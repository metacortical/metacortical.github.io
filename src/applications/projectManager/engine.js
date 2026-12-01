const DAY = 86400000;

function requireValid(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

function isText(value) {
    return typeof value === 'string';
}

function isName(value) {
    return isText(value) && value.trim().length > 0;
}

function isId(value) {
    return Number.isSafeInteger(value) && value > 0;
}

function isNumber(value, min = 0, max = Infinity) {
    return typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= min &&
        value <= max;
}

export function today() {
    const date = new Date();

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
    ].join('-');
}

export function dateToDay(date) {
    requireValid(
        typeof date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(date),
        'Invalid date.'
    );

    const time = Date.parse(`${date}T00:00:00Z`);

    requireValid(
        Number.isFinite(time) &&
        new Date(time).toISOString().slice(0, 10) === date,
        `Invalid date: ${date}.`
    );

    return time / DAY;
}

export function dayToDate(day) {
    return new Date(day * DAY)
        .toISOString()
        .slice(0, 10);
}

export function addDays(date, days) {
    return dayToDate(dateToDay(date) + days);
}

export function createProject(
    name = 'New Project',
    startDate = today()
) {
    return {
        schemaVersion: 1,
        project: {
            id: `project-${Date.now()}`,
            name,
            description: '',
            startDate,
            currency: 'USD',
            tasks: [],
            resources: []
        }
    };
}

export function createSampleProject() {
    const data = createProject(
        'Software Development Project'
    );

    const project = data.project;

    project.description =
        'Fictional software engineering project.';

    project.resources = [
        {
            id: 1,
            name: 'Project Manager',
            type: 'person',
            hourlyRate: 65,
            dailyCapacity: 8,
            notes: ''
        },
        {
            id: 2,
            name: 'Software Engineer',
            type: 'person',
            hourlyRate: 55,
            dailyCapacity: 8,
            notes: ''
        },
        {
            id: 3,
            name: 'Quality Engineer',
            type: 'person',
            hourlyRate: 45,
            dailyCapacity: 8,
            notes: ''
        }
    ];

    const definitions = [
        ['Initiation', 1, [], 100, 1],
        ['Feasibility', 2, [1], 100, 1],
        ['Requirements', 3, [2], 100, 1],
        ['Analysis', 2, [3], 100, 2],
        ['Design', 3, [4], 50, 2],
        ['Implementation', 5, [5], 0, 2],
        ['Documentation', 3, [5], 0, 2],
        ['Integration', 1, [6], 0, 2],
        ['Verification', 2, [8], 0, 3],
        ['Validation', 1, [9], 0, 3],
        ['Formal Acceptance', 0, [7, 10], 0, null],
        ['Production Deployment', 1, [11], 0, 2],
        ['Definition of Done Evaluation', 1, [12], 0, 1]
    ];

    project.tasks = definitions.map(
        ([name, duration, predecessors, progress, resourceId], i) => ({
            id: i + 1,
            name,
            duration,
            predecessors,
            progress,
            assignments: resourceId === null
                ? []
                : [{ resourceId, allocation: 100 }],
            notes: ''
        })
    );

    return data;
}

function topologicalSort(tasks) {
    const byId = new Map(
        tasks.map(task => [task.id, task])
    );

    const successors = new Map(
        tasks.map(task => [task.id, []])
    );

    const incoming = new Map(
        tasks.map(task => [
            task.id,
            task.predecessors.length
        ])
    );

    for (const task of tasks) {
        for (const predecessor of task.predecessors) {
            successors.get(predecessor).push(task.id);
        }
    }

    const queue = tasks
        .filter(task => incoming.get(task.id) === 0)
        .map(task => task.id);

    const order = [];

    for (let i = 0; i < queue.length; i++) {
        const id = queue[i];

        order.push(byId.get(id));

        for (const successor of successors.get(id)) {
            const remaining = incoming.get(successor) - 1;

            incoming.set(successor, remaining);

            if (remaining === 0) {
                queue.push(successor);
            }
        }
    }

    requireValid(
        order.length === tasks.length,
        'Circular task dependencies are not allowed.'
    );

    return { order, successors };
}

export function validateProject(data) {
    requireValid(
        data && data.schemaVersion === 1 && data.project,
        'Unsupported or invalid project schema.'
    );

    const project = data.project;

    requireValid(isName(project.id), 'Invalid project ID.');
    requireValid(isName(project.name), 'Project name is required.');
    requireValid(isText(project.description), 'Invalid project description.');

    dateToDay(project.startDate);

    requireValid(
        typeof project.currency === 'string' &&
        /^[A-Z]{3}$/.test(project.currency),
        'Invalid currency code.'
    );

    requireValid(
        Array.isArray(project.tasks),
        'Invalid task register.'
    );

    requireValid(
        Array.isArray(project.resources),
        'Invalid resource register.'
    );

    const taskIds = new Set();
    const resourceIds = new Set();

    for (const resource of project.resources) {
        requireValid(
            resource && isId(resource.id),
            'Invalid resource ID.'
        );

        requireValid(
            !resourceIds.has(resource.id),
            `Duplicate resource ID: ${resource.id}.`
        );

        resourceIds.add(resource.id);

        requireValid(
            isName(resource.name),
            'Resource name is required.'
        );

        requireValid(
            ['person', 'equipment'].includes(resource.type),
            `Invalid resource type: ${resource.name}.`
        );

        requireValid(
            isNumber(resource.hourlyRate),
            `Invalid hourly rate: ${resource.name}.`
        );

        requireValid(
            isNumber(resource.dailyCapacity, 0.01, 24),
            `Invalid daily capacity: ${resource.name}.`
        );

        requireValid(
            isText(resource.notes),
            'Invalid resource notes.'
        );
    }

    for (const task of project.tasks) {
        requireValid(
            task && isId(task.id),
            'Invalid task ID.'
        );

        requireValid(
            !taskIds.has(task.id),
            `Duplicate task ID: ${task.id}.`
        );

        taskIds.add(task.id);

        requireValid(
            isName(task.name),
            'Task name is required.'
        );

        requireValid(
            Number.isSafeInteger(task.duration) &&
            task.duration >= 0,
            `Invalid duration: ${task.name}.`
        );

        requireValid(
            isNumber(task.progress, 0, 100),
            `Invalid progress: ${task.name}.`
        );

        requireValid(
            task.duration !== 0 ||
            [0, 100].includes(task.progress),
            'Milestone progress must be 0 or 100%.'
        );

        requireValid(
            Array.isArray(task.predecessors),
            `Invalid predecessors: ${task.name}.`
        );

        requireValid(
            Array.isArray(task.assignments),
            `Invalid assignments: ${task.name}.`
        );

        requireValid(
            isText(task.notes),
            'Invalid task notes.'
        );

        const assigned = new Set();

        for (const assignment of task.assignments) {
            requireValid(
                assignment &&
                resourceIds.has(assignment.resourceId),
                `Unknown resource in task: ${task.name}.`
            );

            requireValid(
                !assigned.has(assignment.resourceId),
                `Duplicate resource assignment: ${task.name}.`
            );

            requireValid(
                isNumber(assignment.allocation, 0, 100) &&
                assignment.allocation > 0,
                `Invalid resource allocation: ${task.name}.`
            );

            assigned.add(assignment.resourceId);
        }
    }

    for (const task of project.tasks) {
        const predecessors = new Set();

        for (const id of task.predecessors) {
            requireValid(
                taskIds.has(id),
                `Unknown predecessor ${id}: ${task.name}.`
            );

            requireValid(
                id !== task.id,
                `Task ${task.id} cannot depend on itself.`
            );

            requireValid(
                !predecessors.has(id),
                `Duplicate predecessor ${id}: ${task.name}.`
            );

            predecessors.add(id);
        }
    }

    topologicalSort(project.tasks);

    return true;
}

export function calculateSchedule(data) {
    validateProject(data);

    const project = data.project;

    const { order, successors } =
        topologicalSort(project.tasks);

    const startDay = dateToDay(project.startDate);

    const schedule = new Map();

    let duration = 0;

    // Forward pass.

    for (const task of order) {
        let ES = 0;

        for (const predecessor of task.predecessors) {
            ES = Math.max(
                ES,
                schedule.get(predecessor).EF
            );
        }

        const EF = ES + task.duration;

        schedule.set(task.id, {
            ...task,
            ES,
            EF
        });

        duration = Math.max(duration, EF);
    }

    // Backward pass.

    for (const task of [...order].reverse()) {
        const row = schedule.get(task.id);

        const next = successors.get(task.id);

        let LF = duration;

        for (const successor of next) {
            LF = Math.min(
                LF,
                schedule.get(successor).LS
            );
        }

        const LS = LF - task.duration;

        row.LF = LF;
        row.LS = LS;
        row.float = LS - row.ES;
        row.critical = row.float === 0;

        row.startDate = dayToDate(startDay + row.ES);

        row.finishDate = dayToDate(
            startDay + row.EF -
            (task.duration > 0 ? 1 : 0)
        );
    }

    const resources = new Map(
        project.resources.map(resource => [
            resource.id,
            resource
        ])
    );

    const tasks = project.tasks.map(task => {
        const row = schedule.get(task.id);

        let work = 0;
        let cost = 0;

        for (const assignment of task.assignments) {
            const resource =
                resources.get(assignment.resourceId);

            const hours =
                task.duration *
                resource.dailyCapacity *
                assignment.allocation / 100;

            work += hours;
            cost += hours * resource.hourlyRate;
        }

        return {
            ...row,
            work,
            cost
        };
    });

    const finishOffset = tasks.reduce(
        (latest, task) => Math.max(
            latest,
            task.EF - (task.duration > 0 ? 1 : 0)
        ),
        0
    );

    return {
        tasks,
        duration,
        startDate: project.startDate,
        finishDate: dayToDate(startDay + finishOffset)
    };
}

export function calculateResourceWorkload(
    data,
    schedule = calculateSchedule(data)
) {
    const resources = data.project.resources.map(resource => {
        const assignedTasks = [];

        const boundaries = new Map();

        let work = 0;
        let cost = 0;

        for (const task of schedule.tasks) {
            const assignment = task.assignments.find(
                item => item.resourceId === resource.id
            );

            if (!assignment) continue;

            const dailyHours =
                resource.dailyCapacity *
                assignment.allocation / 100;

            const hours = dailyHours * task.duration;

            assignedTasks.push(task.id);

            work += hours;
            cost += hours * resource.hourlyRate;

            if (task.duration === 0) continue;

            boundaries.set(
                task.ES,
                (boundaries.get(task.ES) ?? 0) + dailyHours
            );

            boundaries.set(
                task.EF,
                (boundaries.get(task.EF) ?? 0) - dailyHours
            );
        }

        const offsets = [...boundaries.keys()]
            .sort((a, b) => a - b);

        const conflicts = [];

        let dailyHours = 0;

        for (let i = 0; i < offsets.length - 1; i++) {
            const start = offsets[i];
            const end = offsets[i + 1];

            dailyHours += boundaries.get(start);

            if (
                end > start &&
                dailyHours > resource.dailyCapacity + 0.000001
            ) {
                conflicts.push({
                    start,
                    end,
                    startDate: addDays(
                        schedule.startDate,
                        start
                    ),
                    finishDate: addDays(
                        schedule.startDate,
                        end - 1
                    ),
                    dailyHours,
                    capacity: resource.dailyCapacity
                });
            }
        }

        return {
            ...resource,
            assignedTasks,
            work,
            cost,
            conflicts
        };
    });

    const conflictingTaskIds = new Set();

    for (const resource of resources) {
        for (const task of schedule.tasks) {
            if (
                task.duration > 0 &&
                resource.assignedTasks.includes(task.id) &&
                resource.conflicts.some(conflict =>
                    task.ES < conflict.end &&
                    task.EF > conflict.start
                )
            ) {
                conflictingTaskIds.add(task.id);
            }
        }
    }

    return {
        resources,
        conflictingTaskIds,
        conflictCount: resources.reduce(
            (total, resource) =>
                total + resource.conflicts.length,
            0
        )
    };
}

export function calculateProjectSummary(
    data,
    schedule = calculateSchedule(data),
    workload = calculateResourceWorkload(data, schedule)
) {
    const tasks = schedule.tasks;

    const totalDuration = tasks.reduce(
        (total, task) => total + task.duration,
        0
    );

    const weightedProgress = tasks.reduce(
        (total, task) =>
            total + task.duration * task.progress,
        0
    );

    const milestones = tasks.filter(
        task => task.duration === 0
    );

    const completed = tasks.filter(
        task => task.progress === 100
    ).length;

    const progress = totalDuration > 0
        ? weightedProgress / totalDuration
        : milestones.length > 0
            ? milestones.filter(
                task => task.progress === 100
            ).length / milestones.length * 100
            : 0;

    return {
        totalTasks: tasks.length,
        completedTasks: completed,
        remainingTasks: tasks.length - completed,
        milestones: milestones.length,
        criticalTasks: tasks.filter(
            task => task.critical
        ).length,
        startDate: schedule.startDate,
        finishDate: schedule.finishDate,
        duration: schedule.duration,
        progress,
        work: tasks.reduce(
            (total, task) => total + task.work,
            0
        ),
        cost: tasks.reduce(
            (total, task) => total + task.cost,
            0
        ),
        resources: data.project.resources.length,
        conflicts: workload.conflictCount
    };
}