import { WeatherForecast, CsvTrans } from '../../types';
import { BaseClient } from './baseClient';

export class ForecastClient extends BaseClient {
  load(): Promise<WeatherForecast[]> {
    return this.getJson('/api/demo/forecast');
  }
}

export class TransClient extends BaseClient {
  load(): Promise<CsvTrans[]> {
    return this.getJson('/api/demo/trans');
  }
}
