package com.adne.schedule;

import com.adne.account.AccountAccess;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static com.adne.schedule.ScheduleModels.Entry;
import static com.adne.schedule.ScheduleModels.Input;

@Service
class ScheduleService {
    private final ScheduleRepository blocks;
    private final AccountAccess accounts;

    ScheduleService(ScheduleRepository blocks, AccountAccess accounts) {
        this.blocks = blocks;
        this.accounts = accounts;
    }

    @Transactional(readOnly = true)
    public List<Entry> list(String studentId) {
        accounts.require(studentId);
        var groups = blocks.findByStudentIdOrderByDayOfWeekAscStartTimeAsc(studentId).stream()
                .collect(Collectors.groupingBy(ScheduleBlock::groupId, LinkedHashMap::new, Collectors.toList()));
        return groups.values().stream().map(ScheduleService::toEntry).toList();
    }

    @Transactional(readOnly = true)
    public Entry get(String studentId, String id) {
        accounts.require(studentId);
        return toEntry(requireGroup(studentId, id));
    }

    @Transactional
    public Entry create(String studentId, UUID id, Input input) {
        accounts.lockForWrite(studentId);
        String groupId = (id == null ? UUID.randomUUID() : id).toString();
        Entry entry = normalize(groupId, input);
        var existing = blocks.findByStudentIdAndGroupIdOrderByDayOfWeekAsc(studentId, groupId);
        if (!existing.isEmpty()) {
            if (entry.equals(toEntry(existing))) return entry;
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe una clase con este identificador.");
        }
        validateOverlap(studentId, entry);
        insert(studentId, entry);
        return entry;
    }

    @Transactional
    public Entry update(String studentId, String id, Input input) {
        accounts.lockForWrite(studentId);
        var existing = requireGroup(studentId, id);
        Entry entry = normalize(id, input);
        validateOverlap(studentId, entry);
        blocks.deleteAll(existing);
        blocks.flush();
        insert(studentId, entry);
        return entry;
    }

    @Transactional
    public void delete(String studentId, String id) {
        accounts.lockForWrite(studentId);
        blocks.deleteAll(requireGroup(studentId, id));
    }

    private List<ScheduleBlock> requireGroup(String studentId, String id) {
        var group = blocks.findByStudentIdAndGroupIdOrderByDayOfWeekAsc(studentId, id);
        if (group.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No encontramos esta clase en tu horario.");
        }
        return group;
    }

    private void validateOverlap(String studentId, Entry entry) {
        if (blocks.overlaps(studentId, entry.id(), entry.daysOfWeek(), entry.startTime(), entry.endTime())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La clase se cruza con otra en tu horario.");
        }
    }

    private void insert(String studentId, Entry entry) {
        blocks.saveAll(entry.daysOfWeek().stream().map(day -> new ScheduleBlock(studentId, entry, day)).toList());
    }

    private static Entry normalize(String id, Input input) {
        var start = input.startTime();
        var end = input.endTime();
        if (start.getHour() < 7 || end.getHour() > 21 || start.getMinute() != 0 || end.getMinute() != 50
                || start.getSecond() != 0 || end.getSecond() != 0 || start.getNano() != 0 || end.getNano() != 0
                || !start.isBefore(end)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona un intervalo válido entre las 07:00 y las 21:50.");
        }
        return new Entry(id, input.courseName().strip(), optional(input.courseCode()), optional(input.classroom()),
                input.daysOfWeek().stream().distinct().sorted().toList(), start, end, input.colorHex().toUpperCase(Locale.ROOT));
    }

    private static String optional(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private static Entry toEntry(List<ScheduleBlock> group) {
        return group.getFirst().toEntry(group.stream().map(ScheduleBlock::dayOfWeek).toList());
    }
}
