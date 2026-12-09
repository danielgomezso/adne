package com.adne.schedule;

import java.time.LocalTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface ScheduleRepository extends JpaRepository<ScheduleBlock, String> {
    List<ScheduleBlock> findByStudentIdOrderByDayOfWeekAscStartTimeAsc(String studentId);

    List<ScheduleBlock> findByStudentIdAndGroupIdOrderByDayOfWeekAsc(String studentId, String groupId);

    @Query("""
            select count(block) > 0 from ScheduleBlock block
            where block.studentId = :studentId and block.groupId <> :groupId
              and block.dayOfWeek in :days and block.startTime < :end and block.endTime > :start
            """)
    boolean overlaps(String studentId, String groupId, List<Integer> days, LocalTime start, LocalTime end);
}
