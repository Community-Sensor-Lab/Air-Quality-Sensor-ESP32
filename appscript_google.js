/*****************************
COMMUNITY SENSOR LAB - ESI ASRC CUNY - 2026
Air Quality System Google Script 
GitHub: https://github.com/Community-Sensor-Lab/Air-Quality-Sensor-ESP32
This script: https://github.com/Community-Sensor-Lab/Air-Quality-Sensor-ESP32/blob/main/appscript_google.js

for testing end points - https://reqbin.com/curl 
BetterLog - https://github.com/peterherrmann/BetterLog 

Header: 
{ "command":"addHeader",
  "sheet_name":"Sheet1",
  "values":"DateTime, Tbme, Pbme, RHbme, CO2, Tco2, RHco2, mPm1.0, mPm2.5, mPm4.0, mPm10, cPm0.5, cPm1.0, cPm2.5, 
    cPm4.0, cPm10, cPm tSize, RHsen, Tsen, VOCs, NOx, Vbat, ID (Mac Address), WiFi, WiFi rssi (dBm), WiFi Quality"
}

Payload example:
{ "command":"appendRow",
  "sheet_name":"Sheet1",
  "values":"2026/12/30 13:15:09, 24.58, 1006.01, 18.76, 476, 19.95, 27.17, 0.10, 0.20, 0.20, 0.20, 
      0.90, 1.10, 1.10, 1.10, 1.10, 0.56, 20.92, 24.90, 26.00, 1.00, 4.18,14:33:5c:99:18:1c,NGENSMOTO,-46,Excellent"
}
**********************/

/**********************************************************************************
 *  Set sheet headers 
 **********************************************************************************/
const SS = SpreadsheetApp.openById('172BlClE_253A8y1HiMwq-t8mU_OICfm5xS5gE3dTORM'); // 'test sheet'
const sheet = SS.getSheetByName('Sheet1');// String payload = "{\"command\":\"appendRow\",\"sheet_name\":\"Sheet1\",\"values\":" + "\"" + outstr + "\"}"

/********************************************
 * BetterLog saves to Google Sheets 'BetterLog - dont delete'
 * https://docs.google.com/spreadsheets/d/1B2AWsd1ERaQHfxh8OtDRngoFK0kGmNL4023jO8gaUHU/edit?gid=33334754#gid=33334754
 * Link to instructions on how to make a new logger sheet are above
 * To activate go to Project Settings>Script Properties and set/make/add DEBUG = true
 *******************************************/
const DEBUG = PropertiesService.getScriptProperties().getProperty('DEBUG') === 'true';
const logger = DEBUG
  ? BetterLog.useSpreadsheet('1B2AWsd1ERaQHfxh8OtDRngoFK0kGmNL4023jO8gaUHU')
  : { log: () => {}, info: () => {}, warning: () => {}, severe: () => {} };

function testBetterLog() {
  logger.log('Hello from testBetterLog');
}

/********************************************************************************
 * Function to send data to Node Red endpoint(/...) M Bellamy
 ********************************************************************************/
function sendToNodeRedPost(data) {
  let url = "https://ngens.environmentalcrossroads.net/nodered/o3ngensrooftopobs"; 
  let encodedCredentials = Utilities.base64Encode("n*******n:N*******n");

  let options = {
    method: "POST",
    contentType: "application/json",
    payload:JSON.stringify(data),
    headers: {
      "Authorization": "Basic " + encodedCredentials
    },
  };
  try {
    logger.log("Calling UrlFetchApp - In ESP8266");
    UrlFetchApp.fetch(url, options);
  } catch (e){
    logger.log("CSLP8266 Error occurred while doing Post to Node Red");
  }  
}

/********************************************************************************
 * DEPLOY ID - Write deployment id in A1 (not sure it's working)
 ********************************************************************************/
function deployID() {
  try {
    //gets url and trims it into the id
    const deploy_url = ScriptApp.getService().getUrl();
    const deployID_match = deploy_url.match(/\/s\/([^\/]+)/); 

    // IMPORTANT: Check if a deployment ID was found before proceeding.
    if (deployID_match && deployID_match[1]) {
      const deployID = deployID_match[1];
      const prevID = sheet.getRange('A1').getValue();

      if (prevID !== deployID) {
        sheet.getRange('A1').setValue(deployID);
        logger.log("Deployment ID updated successfully to: " + deployID);
      } else {
        logger.log("Deployment ID is the same as previous output. No update needed.");
      }
    } else {
      // This warning is normal when the function is executed from the editor
      logger.log("Warning: Could not find deployment ID in the URL. This is normal when running manually from the editor.");
    }
  } catch (e) {
    logger.log("Error in deployID function: " + e.message);
  }
}

/********************************************************************************
 * onOpen modified to work with a special trigger. Must run setup() first
 ********************************************************************************/
function handleOnOpen(e) {
  const ss = e ? e.source : SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('Sheet1'); // Change to your tab name
  //sheet.appendRow([new Date(), 'Sheet opened', 'Some value']);

  logger.log("we are in handleOnOpen()");
  
  // 1. Set the Deployment ID in A1
  //deployID(); // This updates A1. Requires an installable trigger for handleOnOpen.

  // 2. Set the "sample interval" metadata in Row 1, starting from B1
  // This will write to B1, C1, D1.
  sh.getRange(1,2,1,3).setValues([['sample interval', 60, 'seconds']]); 
}

/*************************************************************************************
  * The doPost(e) gets triggered when a client calls a post request on the AppScript 
  * using the Web App Url
 *************************************************************************************/
function doPost(e) {
  
  let parsedData;

  try {
    parsedData = JSON.parse(e.postData.contents);
  }
  catch (error) {
    logger.log("Error occured while trying to parse data")
    return ContentService.createTextOutput("Error in parsing request body: " + error.message);
  }

  let str = "Failed"
  if (parsedData !== undefined) {

    let sensorSheet = SS.getSheetByName(parsedData.sheet_name); 
    let dataArr = parsedData.values.split(",");

    switch (parsedData.command) {
      case "addHeader":
        logger.log("dataArr string");
        logger.log(dataArr);
        dataArr.unshift('google_datetime');
        logger.log(dataArr);
        logger.log(dataArr.length);
        sensorSheet.getRange(1,2,1,3).setValues([['sample interval', 60, 'seconds']]); 
        sensorSheet.getRange(2,1,1,dataArr.length).setValues([dataArr]).setFontWeight("bold"); // put header in row 2
        str = "Success addHeader";
        SpreadsheetApp.flush();      
        break;

      case "appendRow":
        logger.log(dataArr);
        let datetime = new Date();
        // yyyy/mm/dd hh:mm:ss
        dformat = [datetime.getFullYear(), datetime.getMonth() + 1, datetime.getDate()].join('/') + ' ' + [datetime.getHours(), datetime.getMinutes(), datetime.getSeconds()].join(':');
        dataArr.unshift(dformat); 
        sensorSheet.appendRow(dataArr);
        str = "Success appendRow";
        SpreadsheetApp.flush();
        
        logger.log(SS.getId());
        logger.log(dataArr);
        //sendToNodeRedPost(dataArr.slice(0,5));
        break;

        default:
        logger.log("CSLP8266: Failed to proccess data.");    
    }
    

    // return ContentService.createTextOutput(JSON.stringify({"response":sensorSheet.getRange('C1').getValue()})).setMimeType(ContentService.MimeType.JSON);
     return ContentService.createTextOutput( `response:${sensorSheet.getRange('C1').getValue()}`)
    
  } // endif (parsedData !== undefined)
  else {
    logger.log("CSLP8266: Empty or incorrect fomat");
    return ContentService.createTextOutput("Error! Request body empty or in incorrect format.");
  }
}

/*************************************************************************************
  * The doGet(e) gets triggered when a client calls a get request on the AppScript 
  * using the Web App Url
 *************************************************************************************/
/*function doGet(e) {

  let val = e.parameter.value;
  let cal = e.parameter.cal;
  let read = e.parameter.read;


  let range = sheet.getRange('A1');
  let retval = range.getValue();
  // let retval = range.setValue(val).getValue();
  let now = Utilities.formatDate(new Date(), "EST", "yyyy-MM-dd'T'hh:mm a'Z'").slice(11, 19);
  sheet.getRange('B1').setValue(now);
  sheet.getRange('C1').setValue('123');
  logger.log(e.parameter.value);
  logger.log(retval);

  if (retval == e.parameter.value)
    return ContentService.createTextOutput("Successfully wrote " + e.parameter.value + " into spreadsheet.");
  else
    return ContentService.createTextOutput("Unable to write into spreadsheet.\nCheck authentication and make sure the cursor is not on cell 'A1'." + retval + ' ' + e.parameter.value);
}*/

/********************************************************************************
 * Function setup() to be run before handleOnOpen() can work. Run once and forget
 ********************************************************************************/
function setup() {
  const handlerName = 'handleOnOpen';
  const ss = SpreadsheetApp.getActive();
  
  // 1. Initialize DEBUG Script Property if it doesn't exist yet
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('DEBUG') === null) {
    props.setProperty('DEBUG', 'false');
  }
  
  // 2. Remove any existing triggers for this handler to avoid duplicates
  const triggers = ScriptApp.getProjectTriggers();
  for (const trigger of triggers) {
    if (trigger.getHandlerFunction() === handlerName) {
      ScriptApp.deleteTrigger(trigger);
    }
  }
  
  // 3. Create the fresh installable On Open trigger
  ScriptApp.newTrigger(handlerName)
    .forSpreadsheet(ss)
    .onOpen()
    .create();
    
  logger.log('Setup complete: DEBUG property initialized and On open trigger created.');
}

