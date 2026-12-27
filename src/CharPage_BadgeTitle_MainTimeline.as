package spider_characterA_fla
{
   import adobe.utils.*;
   import com.adobe.images.PNGEncoder;
   import com.sociodox.utils.Base64;
   import flash.accessibility.*;
   import flash.desktop.*;
   import flash.display.*;
   import flash.errors.*;
   import flash.events.*;
   import flash.external.*;
   import flash.filters.*;
   import flash.geom.*;
   import flash.globalization.*;
   import flash.media.*;
   import flash.net.*;
   import flash.net.drm.*;
   import flash.printing.*;
   import flash.profiler.*;
   import flash.sampler.*;
   import flash.sensors.*;
   import flash.system.*;
   import flash.text.*;
   import flash.text.engine.*;
   import flash.text.ime.*;
   import flash.ui.*;
   import flash.utils.*;
   import flash.xml.*;
   
   [SWF(width="550",height="350",backgroundColor="#fef0c1",frameRate="24")]
   public dynamic class MainTimeline extends MovieClip
   {
      
      public var txtGuild:TextField;
      
      public var btnBackgroundBack:SimpleButton;
      
      public var btnMoveDown:SimpleButton;
      
      public var btnMakeImage:SimpleButton;
      
      public var btnFlip:SimpleButton;
      
      public var btnSizeDown:SimpleButton;
      
      public var btnBackgroundNext:SimpleButton;
      
      public var btnCamera:SimpleButton;
      
      public var txtWeapon:TextField;
      
      public var btnClose:SimpleButton;
      
      public var ProfilePic:MovieClip;
      
      public var txtArmor:TextField;
      
      public var guildSymbol:MovieClip;
      
      public var movFaction:MovieClip;
      
      public var btnMoveUp:SimpleButton;
      
      public var btnSizeUp:SimpleButton;
      
      public var txtHelm:TextField;
      
      public var btnMoveRight:SimpleButton;
      
      public var txtName:TextField;
      
      public var pMC:AvatarMC;
      
      public var txtPet:TextField;
      
      public var btnCamera2:SimpleButton;
      
      public var btnMoveLeft:SimpleButton;
      
      public var btnReset:SimpleButton;
      
      public var txtFaction:TextField;
      
      public var txtLevel:TextField;
      
      public var txtClass:TextField;
      
      public var txtCape:TextField;
      
      public var txtMisc:TextField;
      
      public var serverFilePath:*;
      
      public var bitModalEnabled:*;
      
      public var mcc:MovieClip;
      
      public var mccBounds:MovieClip;
      
      public var mccContents:MovieClip;
      
      public var helmState:Boolean;
      
      public var armorState:Boolean;
      
      public var capeState:Boolean;
      
      public var weaponState:Boolean;
      
      public var initPassed:Boolean;
      
      public var objChar:Object;
      
      public var bgs:Array;
      
      public var strFrame:String;
      
      public var BGColor:Number;
      
      public var sample:*;
      
      public var versionum:*;
      
      public var sBG:*;
      
      public var url:URLRequest;
      
      public var myLoader:Loader;
      
      public var player:MovieClip;
      
      public var bg:MovieClip;
      
      public var playerMove:Point;
      
      public var playerScale:Number;
      
      public var n:Number;
      
      public function MainTimeline()
      {
         super();
         addFrameScript(0,this.frame1,11,this.frame12,16,this.frame17,23,this.frame24,31,this.frame32);
      }
      
      public function enableModal() : void
      {
         this["txtName"].text = "Callback Got";
         trace("MODAL DETECTED");
      }
      
      public function closeOverlay() : void
      {
      }
      
      public function OutputPNG() : void
      {
         try
         {
            ExternalInterface.call("saveImage",this.encodedScreenShot(this.ClipShot(this.mcc)));
         }
         catch(e:Error)
         {
            this["txtName"].text = e;
         }
      }
      
      public function ClipShot(mc:MovieClip) : Bitmap
      {
         var bm:Bitmap = null;
         var bounder:MovieClip = null;
         var contents:MovieClip = null;
         var hmc:* = undefined;
         var op:* = undefined;
         try
         {
            trace(mc);
            bounder = mc.mcBounds;
            trace(bounder);
            contents = mc.mcContents;
            trace(contents);
            trace(bounder.width);
            trace(bounder.height);
            hmc = new MovieClip();
            trace("HMC created2222");
            try
            {
               mc.addChild(hmc);
            }
            catch(e:Error)
            {
               trace(e);
            }
            trace("HMC created");
            trace(hmc);
            hmc.x = bounder.x;
            hmc.y = bounder.y;
            op = contents.parent;
            hmc.addChild(contents);
            bm = new Bitmap(new BitmapData(bounder.width,bounder.height,true,this.BGColor),PixelSnapping.NEVER);
            bm.bitmapData.draw(hmc);
            op.addChild(contents);
            mc.removeChild(hmc);
            return bm;
         }
         catch(e:Error)
         {
            trace(e);
         }
         return null;
      }
      
      public function encodedScreenShot(b:Bitmap) : String
      {
         var ba:ByteArray = null;
         var encoded:String = null;
         if(b.bitmapData)
         {
            ba = PNGEncoder.encode(b.bitmapData);
            return Base64.encode(ba);
         }
         return "EMPTY";
      }
      
      public function getQuestValue(str:String) : Number
      {
         return parseInt(str,36);
      }
      
      public function getAchievement(index:int) : int
      {
         if(index < 0 || index > 31)
         {
            return -1;
         }
         var iA:* = this.objChar.ia1;
         if(iA == null)
         {
            return -1;
         }
         return (iA & Math.pow(2,index)) == 0 ? 0 : 1;
      }
      
      public function toProperCase(pstr:String) : String
      {
         return pstr.slice(0,1).toUpperCase() + pstr.slice(1,pstr.length).toLowerCase();
      }
      
      public function mcSetColor(oMC:MovieClip, strLocation:String, strShade:String) : *
      {
         this.pMC.setColor(oMC,strLocation,strShade);
      }
      
      public function callback(e:MouseEvent) : void
      {
         this.strFrame = "Pic";
         gotoAndPlay("Blank");
      }
      
      public function onState(e:MouseEvent) : void
      {
         if(this.objChar.strCustHelmName != undefined && this.objChar.strHelmFile != "none")
         {
            this.pMC.helmState = !this.pMC.helmState;
            this.helmState = this.pMC.helmState;
            this.txtHelm.text = this.niceDisplay(this.pMC.helmName);
            if(this.objChar.strHelmFile != "none" && this.getAchievement(1) == 0)
            {
               this.pMC.loadHelm();
            }
            else
            {
               this.pMC.loadHair();
            }
         }
         if(this.objChar.strCustArmorName != undefined)
         {
            this.pMC.armorState = !this.pMC.armorState;
            this.armorState = this.pMC.armorState;
            this.txtArmor.text = this.niceDisplay(this.pMC.armorName);
            this.pMC.loadArmor();
         }
         if(this.objChar.strCustCapeName != undefined && this.objChar.strCapeFile != "none")
         {
            this.pMC.capeState = !this.pMC.capeState;
            this.capeState = this.pMC.capeState;
            this.txtCape.text = this.niceDisplay(this.pMC.capeName);
            if(this.objChar.strCapeFile != "none" && this.getAchievement(0) == 0)
            {
               this.pMC.loadCape();
            }
            else
            {
               this.pMC.mcChar.cape.visible = false;
            }
         }
         if(this.objChar.strCustWeaponName != undefined)
         {
            this.pMC.weaponState = !this.pMC.weaponState;
            this.weaponState = this.pMC.weaponState;
            this.txtWeapon.text = this.niceDisplay(this.pMC.weaponName);
            if(this.objChar.strWeaponFile != "none")
            {
               this.pMC.loadWeapon();
            }
         }
      }
      
      public function niceDisplay(strString:*) : *
      {
         if(strString == null || strString == "")
         {
            strString = "None";
         }
         return strString;
      }
      
      public function ioErrorHandler(event:IOErrorEvent) : void
      {
         trace("ioErrorHandler: " + event);
      }
      
      public function btnMakeClick(e:MouseEvent) : void
      {
         trace("Output start");
         this.OutputPNG();
      }
      
      public function btnCloseClick(e:MouseEvent) : void
      {
         this.strFrame = "Init";
         gotoAndPlay("Blank");
      }
      
      public function up(e:MouseEvent) : *
      {
         this.playerMove.y = -5;
      }
      
      public function right(e:MouseEvent) : *
      {
         this.playerMove.x = 5;
      }
      
      public function down(e:MouseEvent) : *
      {
         this.playerMove.y = 5;
      }
      
      public function left(e:MouseEvent) : *
      {
         this.playerMove.x = -5;
      }
      
      public function sizeUp(e:MouseEvent) : *
      {
         this.playerScale = 0.05;
      }
      
      public function sizeDown(e:MouseEvent) : *
      {
         this.playerScale = -0.05;
      }
      
      public function reset(e:MouseEvent) : *
      {
         this.strFrame = "Pic";
         gotoAndPlay("Blank");
      }
      
      public function resetMove(e:MouseEvent) : *
      {
         this.playerMove.x = 0;
         this.playerMove.y = 0;
      }
      
      public function resetScale(e:MouseEvent) : *
      {
         this.playerScale = 0;
      }
      
      public function update(e:Event) : *
      {
         if(this.playerMove.x != 0 || this.playerMove.y != 0)
         {
            this.player.x += this.playerMove.x;
            this.player.y += this.playerMove.y;
         }
         if(this.playerScale != 0)
         {
            if(this.player.scaleX < 0)
            {
               this.player.scaleX -= this.playerScale;
            }
            else
            {
               this.player.scaleX += this.playerScale;
            }
            this.player.scaleY += this.playerScale;
         }
      }
      
      public function bgNext(e:MouseEvent) : *
      {
         if(this.n == 6)
         {
            this.n = 0;
         }
         ++this.n;
         this.bg.gotoAndStop(this.n);
      }
      
      public function bgLast(e:MouseEvent) : *
      {
         if(this.n == 0)
         {
            this.n = 7;
         }
         --this.n;
         this.bg.gotoAndStop(this.n);
      }
      
      public function dragStart(e:MouseEvent) : *
      {
         this.player.startDrag();
      }
      
      public function dragEnd(e:MouseEvent) : *
      {
         this.player.stopDrag();
      }
      
      public function flipit(e:MouseEvent) : *
      {
         this.player.scaleX *= -1;
      }
      
      public function renderCharPageHeader() : void
      {
         var parameters:Object = this.loaderInfo.parameters;
         var existing:DisplayObject = this.getChildByName("charPageHeader");
         if(existing != null)
         {
            this.removeChild(existing);
         }
         var header:Sprite = new Sprite();
         header.name = "charPageHeader";
         header.graphics.beginFill(0xF8EBC3,1);
         header.graphics.drawRect(0,0,550,140);
         header.graphics.endFill();
         this.addChild(header);

         var characterName:TextField = new TextField();
         characterName.defaultTextFormat = new TextFormat("_sans",24,0x17131B,true,false,false,null,null,"center");
         characterName.width = 550;
         characterName.height = 31;
         characterName.y = 1;
         characterName.selectable = false;
         characterName.text = String(parameters.charName || parameters.strName || "");
         header.addChild(characterName);

         var characterTitle:TextField = new TextField();
         characterTitle.defaultTextFormat = new TextFormat("_sans",18,0x17131B,false,true,false,null,null,"center");
         characterTitle.width = 550;
         characterTitle.height = 25;
         characterTitle.y = 29;
         characterTitle.selectable = false;
         characterTitle.text = String(parameters.charTitle || "");
         header.addChild(characterTitle);

         var count:int = Math.min(6,int(parameters.badgeCount || 0));
         if(count > 0)
         {
            var tileWidth:Number = count > 4 ? 68 : 90;
            var tileHeight:Number = count > 4 ? 62 : 82;
            var spacing:Number = count > 4 ? 8 : 10;
            var stripWidth:Number = count * tileWidth + (count - 1) * spacing;
            var startX:Number = (550 - stripWidth) / 2;
            var index:int = 0;
            while(index < count)
            {
               var badgeUrl:String = String(parameters["badge" + index] || "");
               if(badgeUrl.length > 0)
               {
                  var badgeLoader:Loader = new Loader();
                  badgeLoader.name = "charPageBadge" + index;
                  badgeLoader.x = startX + index * (tileWidth + spacing);
                  badgeLoader.y = 54;
                  badgeLoader.scaleX = tileWidth / 90;
                  badgeLoader.scaleY = tileHeight / 82;
                  badgeLoader.load(new URLRequest(badgeUrl));
                  header.addChild(badgeLoader);
               }
               index++;
            }
         }
      }

      internal function frame1() : *
      {
         this.serverFilePath = this.loaderInfo.url.substring(0,this.loaderInfo.url.lastIndexOf("/") + 1);
         try
         {
            ExternalInterface.addCallback("closeOverlay",this.closeOverlay);
            ExternalInterface.addCallback("enableModal",this.enableModal);
         }
         catch(interfaceError:Error)
         {
            trace("ExternalInterface unavailable; continuing without browser callbacks.");
         }
         this.bitModalEnabled = true;
         this.initPassed = false;
         this.objChar = new Object();
         this.bgs = new Array("default","cp-doomwood.swf","cp-ledgermayne.swf","cp-lightguard.swf","cp-northernlights.swf","cp-sandsea.swf","cp-shadowfall.swf","cp-skyguard.swf","cp-void.swf","cp-yulgar.swf","cp-mogloween.swf","CP-Frostvale.swf","CP-Love.swf","cp-battleon2.swf","cp-chaos.swf","cp-river.swf","cp-whitemap.swf","CP-Underworld2r1.swf","cp-bg18.swf","cp-bg19.swf","cp-bg20.swf","cp-bg21.swf","cp-bg22.swf","cp-bg23.swf","cp-bg24.swf","cp-bg25.swf","cp-bg26.swf","cp-bg27.swf","cp-bg28.swf","cp-bg29.swf","cp-bg30.swf","cp-bg31.swf","cp-bg32.swf","cp-bg33.swf","cp-bg34.swf","cp-bg35.swf");
         this.objChar.strName = root.loaderInfo.parameters.strName;
         this.objChar.intLevel = root.loaderInfo.parameters.intLevel;
         this.objChar.intColorHair = root.loaderInfo.parameters.intColorHair;
         this.objChar.intColorSkin = root.loaderInfo.parameters.intColorSkin;
         this.objChar.intColorEye = root.loaderInfo.parameters.intColorEye;
         this.objChar.intColorTrim = root.loaderInfo.parameters.intColorTrim;
         this.objChar.intColorBase = root.loaderInfo.parameters.intColorBase;
         this.objChar.intColorAccessory = root.loaderInfo.parameters.intColorAccessory;
         this.objChar.strGender = root.loaderInfo.parameters.strGender;
         this.objChar.strClassName = root.loaderInfo.parameters.strClassName;
         this.objChar.strClassFile = root.loaderInfo.parameters.strClassFile;
         this.objChar.strClassLink = root.loaderInfo.parameters.strClassLink;
         this.objChar.strArmorName = root.loaderInfo.parameters.strArmorName;
         this.objChar.strHairFile = root.loaderInfo.parameters.strHairFile;
         this.objChar.strHairName = root.loaderInfo.parameters.strHairName;
         this.objChar.strWeaponFile = root.loaderInfo.parameters.strWeaponFile;
         this.objChar.strWeaponLink = root.loaderInfo.parameters.strWeaponLink;
         this.objChar.strWeaponName = root.loaderInfo.parameters.strWeaponName;
         this.objChar.strCapeFile = root.loaderInfo.parameters.strCapeFile;
         this.objChar.strCapeLink = root.loaderInfo.parameters.strCapeLink;
         this.objChar.strCapeName = root.loaderInfo.parameters.strCapeName;
         this.objChar.strHelmFile = root.loaderInfo.parameters.strHelmFile;
         this.objChar.strHelmLink = root.loaderInfo.parameters.strHelmLink;
         this.objChar.strHelmName = root.loaderInfo.parameters.strHelmName;
         this.objChar.strPetFile = root.loaderInfo.parameters.strPetFile;
         this.objChar.strPetLink = root.loaderInfo.parameters.strPetLink;
         this.objChar.strPetName = root.loaderInfo.parameters.strPetName;
         this.objChar.strWeaponType = root.loaderInfo.parameters.strWeaponType;
         this.objChar.ia1 = root.loaderInfo.parameters.ia1;
         this.objChar.bg = this.getQuestValue(root.loaderInfo.parameters.bgindex);
         this.objChar.strFaction = root.loaderInfo.parameters.strFaction;
         this.objChar.strMiscFile = root.loaderInfo.parameters.strMiscFile;
         this.objChar.strMiscLink = root.loaderInfo.parameters.strMiscLink;
         this.objChar.strMiscName = root.loaderInfo.parameters.strMiscName;
         this.objChar.strCustArmorFile = root.loaderInfo.parameters.strCustArmorFile;
         this.objChar.strCustArmorLink = root.loaderInfo.parameters.strCustArmorLink;
         this.objChar.strCustArmorName = root.loaderInfo.parameters.strCustArmorName;
         this.objChar.strCustHelmFile = root.loaderInfo.parameters.strCustHelmFile;
         this.objChar.strCustHelmLink = root.loaderInfo.parameters.strCustHelmLink;
         this.objChar.strCustHelmName = root.loaderInfo.parameters.strCustHelmName;
         this.objChar.strCustWeaponFile = root.loaderInfo.parameters.strCustWeaponFile;
         this.objChar.strCustWeaponLink = root.loaderInfo.parameters.strCustWeaponLink;
         this.objChar.strCustWeaponName = root.loaderInfo.parameters.strCustWeaponName;
         this.objChar.strCustWeaponType = root.loaderInfo.parameters.strCustWeaponType;
         this.objChar.strCustCapeFile = root.loaderInfo.parameters.strCustCapeFile;
         this.objChar.strCustCapeLink = root.loaderInfo.parameters.strCustCapeLink;
         this.objChar.strCustCapeName = root.loaderInfo.parameters.strCustCapeName;
         this.renderCharPageHeader();
         this.strFrame = "Pic";
         stop();
      }
      
      internal function frame12() : *
      {
         this.renderCharPageHeader();
         stop();
      }
      
      internal function frame17() : *
      {
         stop();
      }
      
      internal function frame24() : *
      {
         this.mcc = this.ProfilePic;
         this.player = this.ProfilePic.mcContents.pMC;
         this.bg = this.ProfilePic.mcContents.mcBackgrounds;
         this.playerMove = new Point(0,0);
         this.playerScale = 0;
         this.n = 1;
         this.player.addEventListener(MouseEvent.MOUSE_DOWN,this.dragStart,false,0,true);
         this.player.addEventListener(MouseEvent.ROLL_OUT,this.dragEnd,false,0,true);
         this.player.addEventListener(MouseEvent.MOUSE_UP,this.dragEnd,false,0,true);
         this.addEventListener(Event.ENTER_FRAME,this.update,false,0,true);
         this.btnMoveUp.addEventListener(MouseEvent.MOUSE_DOWN,this.up,false,0,true);
         this.btnMoveRight.addEventListener(MouseEvent.MOUSE_DOWN,this.right,false,0,true);
         this.btnMoveDown.addEventListener(MouseEvent.MOUSE_DOWN,this.down,false,0,true);
         this.btnMoveLeft.addEventListener(MouseEvent.MOUSE_DOWN,this.left,false,0,true);
         this.btnSizeUp.addEventListener(MouseEvent.MOUSE_DOWN,this.sizeUp,false,0,true);
         this.btnSizeDown.addEventListener(MouseEvent.MOUSE_DOWN,this.sizeDown,false,0,true);
         this.btnMakeImage.addEventListener(MouseEvent.MOUSE_UP,this.btnMakeClick,false,0,true);
         this.btnClose.addEventListener(MouseEvent.MOUSE_UP,this.btnCloseClick,false,0,true);
         this.btnReset.addEventListener(MouseEvent.MOUSE_UP,this.reset,false,0,true);
         this.btnMoveUp.addEventListener(MouseEvent.ROLL_OUT,this.resetMove,false,0,true);
         this.btnMoveRight.addEventListener(MouseEvent.ROLL_OUT,this.resetMove,false,0,true);
         this.btnMoveDown.addEventListener(MouseEvent.ROLL_OUT,this.resetMove,false,0,true);
         this.btnMoveLeft.addEventListener(MouseEvent.ROLL_OUT,this.resetMove,false,0,true);
         this.btnSizeUp.addEventListener(MouseEvent.ROLL_OUT,this.resetScale,false,0,true);
         this.btnSizeDown.addEventListener(MouseEvent.ROLL_OUT,this.resetScale,false,0,true);
         this.btnMoveUp.addEventListener(MouseEvent.MOUSE_UP,this.resetMove,false,0,true);
         this.btnMoveRight.addEventListener(MouseEvent.MOUSE_UP,this.resetMove,false,0,true);
         this.btnMoveDown.addEventListener(MouseEvent.MOUSE_UP,this.resetMove,false,0,true);
         this.btnMoveLeft.addEventListener(MouseEvent.MOUSE_UP,this.resetMove,false,0,true);
         this.btnSizeUp.addEventListener(MouseEvent.MOUSE_UP,this.resetScale,false,0,true);
         this.btnSizeDown.addEventListener(MouseEvent.MOUSE_UP,this.resetScale,false,0,true);
         this.btnBackgroundNext.addEventListener(MouseEvent.MOUSE_UP,this.bgNext,false,0,true);
         this.btnBackgroundBack.addEventListener(MouseEvent.MOUSE_UP,this.bgLast,false,0,true);
         this.btnFlip.addEventListener(MouseEvent.MOUSE_UP,this.flipit,false,0,true);
         this.pMC = this.ProfilePic.mcContents.pMC;
         this.pMC.pAV.objData = this.objChar;
         this.pMC.helmState = this.helmState;
         this.pMC.armorState = this.armorState;
         this.pMC.capeState = this.capeState;
         this.pMC.weaponState = this.weaponState;
         this.initPassed = true;
         this.pMC.loadArmor();
         if(this.objChar.strMiscFile != undefined)
         {
            this.pMC.loadMisc();
         }
         if(this.objChar.strHelmFile != "none" && this.getAchievement(1) == 0)
         {
            this.pMC.loadHelm();
         }
         else
         {
            this.pMC.loadHair();
         }
         if(this.objChar.strCapeFile != "none" && this.getAchievement(0) == 0)
         {
            this.pMC.loadCape();
         }
         else
         {
            this.pMC.mcChar.cape.visible = false;
         }
         if(this.objChar.strPetFile != "none" && this.getAchievement(2) == 0)
         {
            this.pMC.loadPet();
         }
         trace("btnMakeImage");
         stop();
      }
      
      internal function frame32() : *
      {
         trace(this.strFrame);
         gotoAndPlay(this.strFrame);
      }
   }
}


