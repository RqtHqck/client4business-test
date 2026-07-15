import {
    IsEnum,
    IsString,
    IsArray,
    IsOptional,
    IsNotEmpty,
    ArrayMinSize,
    MaxLength,
} from "class-validator";

export enum SourceType {
    publication = "publication",
    scenario = "scenario",
    edit = "edit",
    external = "external",
}

export class CreateApprovalRequestDto {
    @IsEnum(SourceType)
    sourceType!: SourceType;

    @IsString()
    @IsNotEmpty()
    sourceId!: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    title!: string;

    @IsString()
    @IsOptional()
    @MaxLength(1000)
    description?: string;

    @IsArray()
    @IsString({ each: true })
    @IsNotEmpty({ each: true })
    @ArrayMinSize(1)
    reviewerUserIds!: string[];
}
