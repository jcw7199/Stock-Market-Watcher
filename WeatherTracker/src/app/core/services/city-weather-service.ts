import {inject, Injectable, input} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { each } from 'chart.js/helpers';
import { Observable } from 'rxjs';
import { formatDate } from '@angular/common';

@Injectable({
  providedIn: 'root'
})

export class CityWeatherService{
    
    private http = inject(HttpClient);
    public getWeather(){

        // replace the "demo" apikey below with your own key from https://www.alphavantage.co/support/#api-key
        
                
    }   
    private RESULT_SIZE: number = 100;

    public getCities(city: string): Observable<Object>{
        
        var url = `https://geocoding-api.open-meteo.com/v1/search?name=${city}&count=${this.RESULT_SIZE}&language=en&format=json`;
        var data: Observable<Object>;
    
        data = this.http.get(url)

        return data;

    }

    public async getHourlyWeather(city: MyCity, date: string, mode: string, units: any)
    {
        console.log(date)

        var forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${city.cityLatitude}&longitude=${city.cityLongitude}&hourly=${mode}&timezone=auto&start_date=${date}&end_date=${date}&temperature_unit=${units.temperature}&wind_speed_unit=${units.windSpeed}&precipitation_unit=${units.precipitation}`;

        var archiveUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=${city.cityLatitude}&longitude=${city.cityLongitude}&hourly=${mode}&timezone=auto&start_date=${date}&end_date=${date}&temperature_unit=${units.temperature}&wind_speed_unit=${units.windSpeed}&precipitation_unit=${units.precipitation}`;
        var data: Observable<Object>;
        
        var currentDate: any = new Date(); // "YYYY-MM-DD"
        currentDate.setHours(0);
        currentDate = currentDate.toISOString().split('T')[0];
          
        console.log("Archive url?  ", date < currentDate, " Selected: ", date, " Current: ", currentDate)
        if (date < currentDate)
        {
            data = this.http.get(archiveUrl);
        }
        else
        {
            data = this.http.get(forecastUrl);
        }

        return data;
    }

    myFormatDate(date: Date)
    {
        var year = date.getFullYear();
        var day = date.getDate();
        var month = date.getMonth() + 1;
        console.log(day)

        console.log(`${year}-${month >= 10 ? `${month}` : `0${month}` }-${day >= 10 ? `${day}` : `0${day}`}`)
        return `${year}-${month >= 10 ? month : `0${month}` }-${day >= 10 ? day : `0${day}`}`
    }
}

export class MyCity {
   public cityID: string = "";
   public cityName: string = "";
   public cityCountry: string = "";
   public cityLatitude: number = -1;
   public cityLongitude: number = -1;
   public cityStr: string = "";
   public backgroundColor: string = "";
   
}