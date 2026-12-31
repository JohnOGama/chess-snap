import { Module } from '@nestjs/common';
import { FriendsController } from './friends/friends.controller.js';
import { GamesController } from './friends/games.controller.js';
import { HistoryController } from './history/history.controller.js';
import { MeController } from './account/me.controller.js';
import { ProfileController } from './profile/profile.controller.js';
import { PuzzlesController, StreakController } from './progress/progress.controller.js';
import { RecognizeController } from './recognize/recognize.controller.js';
import { RecognizeService } from './recognize/recognize.service.js';
import { StatsController } from './usage/stats.controller.js';
import { UsageService } from './usage/usage.service.js';

@Module({
  controllers: [RecognizeController, MeController, StreakController, PuzzlesController, FriendsController, GamesController, HistoryController, StatsController, ProfileController],
  providers: [RecognizeService, UsageService],
})
export class AppModule {}
