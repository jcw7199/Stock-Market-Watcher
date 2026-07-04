import { Component, ElementRef, ViewChild, AfterViewInit, Injectable, EnvironmentInjector, inject, runInInjectionContext, viewChild } from '@angular/core';
import { Chart, ChartConfiguration, ChartData, Colors, registerables } from 'chart.js';
import { CityWeatherService } from '../../../core/services/city-weather-service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MyCity } from '../../../core/services/city-weather-service';
import { ChangeDetectorRef } from '@angular/core';
import { ValidationErrors } from '@angular/forms';
import { AbstractControl, FormControl, FormsModule, ValidatorFn } from '@angular/forms';
import { RegularExpressionLiteral } from '@angular/compiler';
import { firstValueFrom, map, Observable } from 'rxjs';
import { Home } from '../../home/components/home';
import { EventManager } from '@angular/platform-browser';
import Swal from 'sweetalert2';

Chart.register(...registerables)
@Component({
  selector: 'app-city',
  templateUrl: './city.html',
  styleUrl: './city.css',
  imports: [FormsModule, Home, RouterLink]
})


export class City implements AfterViewInit {

  //element refs
  @ViewChild('myChart', { static: false }) myChart!: ElementRef;
  @ViewChild('unitSelect', { static: false }) unitSelect!: ElementRef;
  @ViewChild('chartTypeSelect', { static: false }) chartType!: ElementRef;
  @ViewChild('startDatePicker', { static: false }) startDatePicker!: ElementRef;
  @ViewChild('startDatePicker', { static: false }) startDatePickerValidator!: ElementRef<HTMLInputElement>;
  @ViewChild('endDatePicker', { static: false }) endDatePicker!: ElementRef;
  @ViewChild('endDatePicker', { static: false }) endDatePickerValidator!: ElementRef<HTMLInputElement>;
  @ViewChild('weatherModeSelect', { static: false }) weatherModeSelect!: ElementRef;
  @ViewChild('changeCityDialog', { static: false }) changeCityDialog!: ElementRef;
  @ViewChild('', {static: false}) cityValidator!: ElementRef;

  //injected services
  private weatherService = inject(CityWeatherService);
  private activatedRoute = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);

  public cityName: string | null = "";
  public currentCity!: MyCity;
  public cities: MyCity[] = [];

  public defaultDate = "";
  public hideError = "true";
  private weatherMode: string = "temperature_2m";

  public unit: string = "";
  public unitsList: any[] = [];
  public currrentUnit: string = this.unit;
  private currentUnits: any = {
    temperature: "celsius",
    precipitation: "mm",
    windSpeed: "kmh"
  };

  public differenceInDays: number = 0;
  public chartLoadPercentage: number = 0;
  public isChartLoading = false;

  //chart variables
  private chart: Chart | null = null; 
  private options = {
      scales: {
          y: {
            title: {
              display: true,
              align: 'center',
              text: '',
              color: 'black',
              font: {
                family: 'Arial',
                size: 14,
                weight: 'bold',
          },
          
          padding: {
            top: 10,
            bottom: 5,
            left: 0,
            right: 0,
          },
            },
            beginAtZero: true
          },
          x: {
            title: 
            {
              display: true,
              align: 'center',
              text: '',
              color: 'black',
              font: {
                family: 'Arial',
                size: 14,
                weight: 'bold',
              },
              padding: {
                top: 10,
                bottom: 5,
                left: 0,
                right: 0,
              },
            }
          }
      },
      
  }

  ngOnInit(){
    console.log(this.currentCity)
    
    //get city name
    this.cityName = this.activatedRoute.snapshot.paramMap.get('name');
    
    //initialize currentCity and cities list
    if(this.cities.length == 0)
    {
      this.currentCity = history.state?.['city'];
      this.currentCity.backgroundColor = `rgb(${Math.random() * 255},${Math.random() * 255},${Math.random() * 255})`;
      this.cities.push(this.currentCity);
    }

    //initialize units
    this.changeUnits();
    
    //default to today's date.
    var date = new Date();
    date.setHours(0);
    this.defaultDate = date.toISOString().split('T')[0];
    console.log("City: ", this.currentCity);
  
  }

  //set date picker and generate initial chart using today's hourly weather.
  ngAfterViewInit(){
    console.log("After View INIT", this.defaultDate)
    this.startDatePicker.nativeElement.value = this.defaultDate;
    this.cdr.detectChanges();
    this.getHourlyWeather();
    
  }


  //change chart from bar chart, to line chart, etc.
  async changeChartType(){

    if (this.chart)
    {
      //get chart config to change chart type
      var config: any = this.chart.config;
      config.type = this.chartType.nativeElement.value;      
      this.chart.update('active');
    }
  }
  
  //change the color cooresponding to a given city on the chart.
  changeCityColor(city: MyCity, color: any)
  {
    //update city color
    city.backgroundColor = color.value;
    
    //loop through each dataset, if it matches the given city, update its color.
    //uses the parsing option in chartjs to hold a unique id for each dataset.
    this.chart?.data.datasets.forEach(element => {
      var el: any = element.parsing?.valueOf();
      console.log(el)
      if(el.id == city.cityID)
      {
        element.backgroundColor = color.value;
        element.borderColor = color.value;
        element.hoverBorderColor = color.value,
        element.hoverBackgroundColor = color.value;
      }
    });
    this.chart?.update('active')
    this.cdr.detectChanges();
  }

  //remove all chart data
  async resetChartData()
  {
    if(this.chart)
    {
      //reset labels and datasets
      this.chart.data.labels = [];
      this.chart.data.datasets = []

      this.options.scales.x.title.text = "";
      this.options.scales.y.title.text = "";

      this.chart?.update('active');
      console.log("Reset done")
    }
    else{
      console.log("No chart to reset")
    }
  }

  //converts the units based on the current weather mode.
  async convertUnit(){
    
    switch(this.weatherMode)
    {
      case 'temperature_2m':
        await this.convertTemperatureUnit();
        break;
      case 'rain':
      case 'snowfall':
        await this.convertPrecipitationUnit();
        break;
      case 'wind_speed_10m':
        await this.convertWindSpeedUnit();
        break;
      default:
        break;
    }
    this.currrentUnit = this.unitSelect.nativeElement.value
    this.options.scales.y.title.text = `${this.weatherModeSelect.nativeElement.options[this.weatherModeSelect.nativeElement.selectedIndex].text} in ` + 
                                       `${this.unitSelect.nativeElement.options[this.unitSelect.nativeElement.selectedIndex].text}`;

    this.chart?.update('active');

  }
  
  //unit conversions for temperature
  async convertTemperatureUnit(){

    var arr: any = [];
    if (this.unitSelect.nativeElement.value == "celsius")
    {
      //convert each element from celsius to fahrenheit
      this.chart?.data.datasets.forEach( (dataset) => {
        dataset.data.map((element: any) => {
          arr.push((element - 32) / (9/5));
          console.log(element)
        })

        dataset.data = arr;
        arr = [];
      });

      console.log(arr)
    }
    else
    {
      //convert each element from fahrenheit to celsius
      this.chart?.data.datasets.forEach( (dataset) => {
        dataset.data.map((element: any) => {
          arr.push(element * (9/5) + 32);
          console.log(element)
        })

        dataset.data = arr;
        arr = [];
      });
    }
    
    //update current units
    this.currentUnits.temperature = this.unitSelect.nativeElement.value
    this.chart?.update('active');
  }

  //unit conversions for precipitation
  async convertPrecipitationUnit(){
  
    var arr: any = [];

    if(this.unitSelect.nativeElement.value == 'mm')
    {
      //convert from inches to millimeters
      this.chart?.data.datasets.forEach( (dataset) => {
        dataset.data.map((element: any) => {
          arr.push(element * 25.4);
          console.log(element)
        })

        dataset.data = arr;
        arr = [];
      });
    }
    else
    {
      //convert from millimeters to inches.
      this.chart?.data.datasets.forEach( (dataset) => {
        dataset.data.map((element: any) => {
          arr.push(element * 0.0393700787);
          console.log(element)
        })

        dataset.data = arr;
        arr = [];
      });
    }

    //update current units
    this.currentUnits.precipitation = this.unitSelect.nativeElement.value

    this.chart?.update('active');

  }
  
  //unit conversions for wind speed
  async convertWindSpeedUnit(){
    var arr: any = [];
    
    //convert each element from the current unit to the new one selected
    this.chart?.data.datasets.forEach(dataset => {
      dataset.data.forEach((element: any) => {
        console.log("Wind: ", element)
        switch(this.currrentUnit)
        {
          case "kmh":
            switch (this.unitSelect.nativeElement.value)
            {
              //kilometers per hour to miles per hour
              case "mph":
                arr.push(element * 1.609344);
                break;

              //kilometers per hour to meters per second
              case "ms":
                arr.push(element * 3.6);
                break;
              
              //kilometers per hour to knots
              case "kn":
                arr.push(element * 1.852);     
                break;
            }
            break;

          case "mph":
            switch (this.unitSelect.nativeElement.value)
            {
              case "kmh":
                arr.push(element * 0.6213711922); 
                break;

              case "ms":
                arr.push(element * 2.2369362921); 
                break;
              case "kn":
                arr.push(element * 1.150779448); 
                break;
            }
            break;

          case "ms":
            switch (this.unitSelect.nativeElement.value)
            {
              case "mph":
                arr.push(element * 0.44704); 
                break;

              case "kmh":
                arr.push(element * 0.2777777778); 
                break;

              case "kn":
                arr.push(element * 0.51444424416); 
                break;
            }
            break;

          case "kn":
            switch (this.unitSelect.nativeElement.value)
            {
              case "mph":
                arr.push(element * 0.868976); 
                break;

              case "ms":
                arr.push(element * 1.9438444924574); 
                break;

              case "kmh":
                arr.push(element * 0.5399568035); 
                break;
            }
            break;

          default:
            break;
        }
      });

      dataset.data = arr;
      arr = [];
    });
    
    //update current units
    this.currentUnits.windSpeed = this.unitSelect.nativeElement.value

    this.chart?.update('active');
    

  }


  //make sure start date is before end date and report custom validity otherwise
  async checkDates() {
    if(this.endDatePicker.nativeElement.value < this.startDatePicker.nativeElement.value)
    {
      var val = this.endDatePicker.nativeElement.value;

      this.endDatePickerValidator.nativeElement.setCustomValidity('End date should be after start date');
      this.endDatePickerValidator.nativeElement.reportValidity();
      console.log(val);
      this.endDatePicker.nativeElement.value = val;
    }
    
  }

  //update weather mode 
  async changeWeatherMode(){
    this.weatherMode = this.weatherModeSelect.nativeElement.value;
    this.cdr.detectChanges();
  }

  //update units for current weather mode
  async changeUnits(){
    switch(this.weatherMode)
    {
      case 'temperature_2m':
        this.unitsList = [{label: "Celsius", value: "celsius"}, {label: "Fahrenheit", value: "fahrenheit"}]
        break;
      case 'rain':
      case 'snowfall':
        this.unitsList = [{label: "Millimeters", value: "mm"}, {label: "Inches", value: "inch"}]
        break;
      case 'wind_speed_10m':
        this.unitsList = [
          {label: "Kilometers Per Hour", value: "kmh"}, {label: "Meters per Second", value: "ms"},
          {label: "Miles per Hour", value: "mph"}, {label: "Knots", value: "kn"}
        ]
        break;
      default:
        this.unitsList = [];
        break;
    }

    if (this.unitsList.length > 0)
    {
      this.currrentUnit = this.unitsList[0].value;

    } 
    this.cdr.detectChanges();
  }

  //get the hourly weather of a given day
  async getHourlyWeather(){

    //reset chart data
    this.resetChartData();
    
    //for each city, get the weather for the given day
    for (var i = 0; i < this.cities.length; i++){

      //get data from weather service
      var weatherData = this.weatherService.getHourlyWeather(this.cities[i], 
                                                    this.startDatePicker.nativeElement.value, 
                                                    this.weatherMode, this.currentUnits);

      const data: any = await firstValueFrom(await weatherData);
      console.log("Back from service")


      //update units
      this.changeUnits();


      //define labels for data
      var xAxisLabel = new Date(data["hourly"]["time"][1]).toDateString();
      this.options.scales.x.title.text = "Hours of day for " + xAxisLabel;

      var modeStr =  `${this.weatherModeSelect.nativeElement.options[this.weatherModeSelect.nativeElement.selectedIndex].text}`       
      var unitStr = `${this.unitSelect.nativeElement.options[this.unitSelect.nativeElement.selectedIndex].text}`;
      this.options.scales.y.title.text = modeStr + " in " + unitStr;

      if(this.chart)
      {
      
        this.chart.data.labels = data["hourly"]["time"].map((time: string) => time.split('T')[1]);
        //create a push a dataset to the chart based on the current city
        this.chart.data.datasets.push({
          label: this.cities[i].cityName, 
          data: data["hourly"][this.weatherMode], 
          backgroundColor: this.cities[i].backgroundColor,
          borderColor: this.cities[i].backgroundColor,
          hoverBorderColor: this.cities[i].backgroundColor,
          hoverBackgroundColor: this.cities[i].backgroundColor,
          parsing:
          {
            id: this.cities[i].cityID
          }
        })
        
        this.chart.update('active');
      }
      else
      {
        console.log("New chart for ", this.cities[i]);

        //create chart data for first city
        var chartData: ChartData = {
          labels: data["hourly"]["time"].map((time: string) => time.split('T')[1]),
          datasets: [{
              label: `${this.cities[i].cityName}`,
              data: data["hourly"][this.weatherMode],
              backgroundColor: this.cities[i].backgroundColor,
              borderColor: this.cities[i].backgroundColor,
              hoverBorderColor: this.cities[i].backgroundColor,
              hoverBackgroundColor: this.cities[i].backgroundColor,
            
              parsing:
              {
                id: this.cities[i].cityID
              }
          }]
        }

        //generate chart and add data from first city
        this.chart = new Chart(this.myChart.nativeElement, {
          type: this.chartType.nativeElement.value,
          data: chartData,
          options: this.options
        })
      }

      //wait 0.5 seconds between api calls, one call per city.
      await new Promise(r => setTimeout(r, 500));   
    }

    
    //final chart update
    this.chart?.update('active');

  }

  //gets the average weather per day over a given date range
  async getAverageWeatherPerDay(){

    //start and end date
    var start: Date = new Date(this.startDatePicker.nativeElement.value + "T12:00:00");
    var end: Date = new Date(this.endDatePicker.nativeElement.value + "T12:00:00");

    //disable buttons and inputs while the chart is being generated
    this.isChartLoading = true;


    if(this.startDatePicker.nativeElement.value && this.endDatePicker.nativeElement.value)
    {
      if(start.toISOString() <= end.toISOString())
      {
        //calculate the difference in days
        const date1: Date = start; 
        const date2: Date = end;
        const differenceInMs: number = Math.abs(date2.getTime() - date1.getTime());
        const millisecondsInDay: number = 1000 * 60 * 60 * 24;
        
        this.differenceInDays = Math.floor(differenceInMs / millisecondsInDay);
        const totalDays = this.differenceInDays;
    
        console.log('Number of days between the two dates:', this.differenceInDays);
        
        //reset chart or generatet blank chart
        if (this.chart)
        {
          await this.resetChartData();
        }
        else
        {
          this.chart = new Chart(this.myChart.nativeElement, {
            type: this.chartType.nativeElement.value,
            data: {labels: [], datasets: []},
            options: this.options
        })
        }
        
        //update units
        this.changeUnits();

        //add labels
        this.options.scales.x.title.text = "Dates";
        var modeStr =  `${this.weatherModeSelect.nativeElement.options[this.weatherModeSelect.nativeElement.selectedIndex].text}`       
        var unitStr = this.currrentUnit;
        this.options.scales.y.title.text = "Average " + modeStr + " in " + unitStr;        
        
        //generate empty dataset for each city
        this.cities.forEach(city => {
          this.chart?.data.datasets.push({label: city.cityName, data: [], backgroundColor: city.backgroundColor, 
                                          borderColor: city.backgroundColor,
                                          hoverBorderColor: city.backgroundColor,
                                          hoverBackgroundColor: city.backgroundColor,
                                          parsing: {id: city.cityID}})
        });

        //loop from start date to end
        while(start <= end)
        {
          for (var i = 0; i < this.cities.length; i++)
          {
            //get hourly weather for current city on current day
            var tempData = this.weatherService.getHourlyWeather(this.cities[i], start.toISOString().split('T')[0], 
                                                       this.weatherMode, this.currentUnits);
            
            const cityData: any = await firstValueFrom(await tempData);
            
            //find the average of the hourly weather
            var avg = cityData["hourly"][this.weatherMode].reduce((acc: number, current: number) => acc += current) / 24;
            
            //add to city's dataset.
            if (this.chart?.data.datasets[i])
            {
              this.chart?.data.datasets[i].data.push(avg);
            }
            this.chart?.update('active');
          }
  
          //add label
          this.chart?.data.labels?.push(start.toISOString().split('T')[0])
          
          //increment start date for loop
          start.setDate(start.getDate() + 1);

          //calculate chart loading percentage
          this.differenceInDays--;
          this.chartLoadPercentage = Math.round(((totalDays - this.differenceInDays) / totalDays) * 100);
          this.cdr.detectChanges();
                    
          //wait 0.5 seconds between api calls
          await new Promise(r => setTimeout(r, 500)); 
        }

        //update chart
        this.differenceInDays = 0;
        this.chartLoadPercentage = 0;
        this.chart?.update('active');
      }
      else
      {
        //notify user to fix date format.
        this.checkDates();
      }
    }
    else
    {
      //report custom validity if start or end date is null.
      if(!this.startDatePicker.nativeElement.value)
      {
        this.startDatePickerValidator.nativeElement.setCustomValidity("Please pick a start date first");
        this.startDatePickerValidator.nativeElement.reportValidity();
      }

      if(!this.endDatePicker.nativeElement.value)
      {
        this.endDatePickerValidator.nativeElement.setCustomValidity("Please pick an end date first");
        this.endDatePickerValidator.nativeElement.reportValidity();
      }
    }

    

    //re-enable inputs
    this.isChartLoading = false;
    this.cdr.detectChanges();

  }

  //show a given dialog
  async showDialog(dialog: any){
    console.log("show: ", dialog)
    dialog.showModal();
  }

  //close a given dialog
  async closeDialog(dialog: any){
    console.log("close dialog")
    dialog.close();
  }

  //check if a city has already been added
  async checkCity(city: MyCity)
  {
    var cityFound: boolean = false;
    this.cities.forEach((element: MyCity) => {
      if (element.cityStr == city.cityStr)
      {
        cityFound = true;        
      }
    }); 
    
    return cityFound;
  }

  //change the current city
  async changeCity(city: MyCity, dialog: any)
  {
    city.backgroundColor = `rgb(${Math.random() * 255},${Math.random() * 255},${Math.random() * 255})`
    this.currentCity = city;
    this.cities = [];
    this.cities.push(this.currentCity);
    await this.closeDialog(dialog);

    //get the weather for the new city
    this.getHourlyWeather();
    this.cdr.detectChanges();
    console.log("Change city: ", this.currentCity)
  }

  //add city to list of cities
  async addCity(city: MyCity, dialog: any)
  {    
    
    var cityFound: boolean = false;
    
    if (city)
    {
      cityFound = await this.checkCity(city)
      //verify city chosen is not already in the list
      if (cityFound == false)
      {
        //generate a random color for the city
        city.backgroundColor = `rgb(${Math.random() * 255},${Math.random() * 255},${Math.random() * 255})`
        
        //add city to list
        this.cities.push(city);
        console.log(this.cities)
        this.closeDialog(dialog);
        this.getHourlyWeather();

        this.cdr.detectChanges();
        this.currentCity = city;

      }
      else
      {
        //alert user of duplicate city choice
        dialog.close();
        Swal.fire({
          title: "Error!",
          text: "This city has already been added!",
          icon: "error"
        },).then((result) => {
          dialog.showModal()
        })
        console.log("Dupe city");
      }
    }  
  }

  //remove a city from list of cities
  async removeCity(cityToRemove: MyCity)
  {
    //remove city from list
    for (var i = 0; i < this.cities.length; i++)
    {
      if (this.cities[i].cityID == cityToRemove.cityID)
      {
        this.cities.splice(i, 1);
        this.currentCity = this.cities[0];
      }
    }

    //remove city dataset from chart datasets
    if (this.chart?.data.datasets)
    {
      for (var i = 0; i < this.chart?.data.datasets.length; i++)
      {
        var el: any = this.chart.data.datasets[i].parsing?.valueOf();
        if(el.id == cityToRemove.cityID)
        {
          this.chart.data.datasets.splice(i, 1);
          this.chart.update('active');
          break;
        }
      }
    }

    this.cdr.detectChanges();
  }
}