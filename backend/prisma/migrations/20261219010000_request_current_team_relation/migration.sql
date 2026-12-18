-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_current_team_id_fkey" FOREIGN KEY ("current_team_id") REFERENCES "service_teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;

